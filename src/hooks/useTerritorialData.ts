import { useEffect, useMemo, useRef, useState } from 'react';
import { SEED_CIRCUITOS, SEED_ESCUELAS } from '../data/jujuyCircuitsSeed';
import {
  isProvincialAdminRole,
  seedJujuyData,
  subscribeAcciones,
  subscribeCircuitos,
  subscribeEscuelas,
  subscribeReferentes,
  subscribeVoluntarios,
} from '../services/firestoreService';
import type {
  AccionTerritorial,
  Circuito,
  CircuitoMetricas,
  EscuelaVotacion,
  NivelCobertura,
  Referente,
  UsuarioPerfil,
  Voluntario,
} from '../types';

function daysBetweenToday(isoDate: string): number {
  const now = new Date();
  const target = new Date(`${isoDate}T12:00:00`);
  return Math.floor((now.getTime() - target.getTime()) / (1000 * 60 * 60 * 24));
}

function calcularNivelCobertura(
  referente: Referente | null,
  voluntariosActivos: number,
  accionesRecientes: number
): { nivel: NivelCobertura; porcentaje: number } {
  const refScore = referente ? 25 : 0;
  const volScore = Math.min(45, voluntariosActivos * 15);
  const accScore = Math.min(30, accionesRecientes * 15);
  const porcentaje = Math.min(100, refScore + volScore + accScore);

  if (voluntariosActivos >= 3 && accionesRecientes >= 2 && referente) {
    return { nivel: 'alta', porcentaje: Math.max(porcentaje, 75) };
  }
  if (referente || voluntariosActivos >= 1 || accionesRecientes >= 1) {
    return { nivel: 'media', porcentaje: Math.max(porcentaje, 25) };
  }
  return { nivel: 'sin_cobertura', porcentaje: 0 };
}

export function useTerritorialData(
  uid: string | undefined,
  perfil: UsuarioPerfil | null,
  isAdminProvincial: boolean
) {
  const [circuitos, setCircuitos] = useState<Circuito[]>([]);
  const [escuelas, setEscuelas] = useState<EscuelaVotacion[]>([]);
  const [referentes, setReferentes] = useState<Referente[]>([]);
  const [voluntarios, setVoluntarios] = useState<Voluntario[]>([]);
  const [acciones, setAcciones] = useState<AccionTerritorial[]>([]);
  const [circLoaded, setCircLoaded] = useState(false);
  const [escLoaded, setEscLoaded] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const autoSeedAttempted = useRef(false);

  const isApproved = Boolean(
    uid && perfil && (isAdminProvincial || perfil.estadoAcceso === 'aprobado')
  );

  useEffect(() => {
    autoSeedAttempted.current = false;
    setCircLoaded(false);
    setEscLoaded(false);

    if (!isApproved || !perfil) {
      setCircuitos([]);
      setEscuelas([]);
      setReferentes([]);
      setVoluntarios([]);
      setAcciones([]);
      setLoadingData(false);
      return;
    }

    setLoadingData(true);
    setDataError(null);
    let initialCircDone = false;

    const scope = {
      rol: isAdminProvincial ? ('admin_general' as const) : perfil.rol,
      departamento: perfil.departamento ?? null,
      circuitoId: perfil.circuitoId ?? null,
    };

    const unsubCirc = subscribeCircuitos(scope, (items) => {
      setCircuitos(items);
      initialCircDone = true;
      setCircLoaded(true);
      setLoadingData(false);
    });

    const unsubEsc = subscribeEscuelas(scope, (items) => {
      setEscuelas(items);
      setEscLoaded(true);
    });
    const unsubRef = subscribeReferentes(scope, setReferentes);
    const unsubVol = subscribeVoluntarios(scope, setVoluntarios);
    const unsubAcc = subscribeAcciones(scope, setAcciones);

    const timer = setTimeout(() => {
      if (!initialCircDone) {
        setLoadingData(false);
      }
    }, 4000);

    return () => {
      clearTimeout(timer);
      unsubCirc();
      unsubEsc();
      unsubRef();
      unsubVol();
      unsubAcc();
    };
  }, [
    isApproved,
    isAdminProvincial,
    perfil?.rol,
    perfil?.departamento,
    perfil?.circuitoId,
    perfil?.estadoAcceso,
  ]);

  useEffect(() => {
    if (
      !uid ||
      !isAdminProvincial ||
      !isProvincialAdminRole(perfil?.rol) && !isAdminProvincial ||
      !circLoaded ||
      !escLoaded ||
      autoSeedAttempted.current
    ) {
      return;
    }

    const seedCircById = new Map(SEED_CIRCUITOS.map((s) => [s.id, s]));
    const needsCircSync =
      circuitos.length < SEED_CIRCUITOS.length ||
      circuitos.some((c) => {
        if (!c.departamento) return true;
        const seed = seedCircById.get(c.id);
        if (!seed) return false;
        const puntos = c.geojson?.puntos ?? [];
        if (puntos.length !== seed.geojson.puntos.length) return true;
        return puntos.some(
          (pt, idx) =>
            Math.abs(pt.lat - seed.geojson.puntos[idx].lat) > 1e-6 ||
            Math.abs(pt.lng - seed.geojson.puntos[idx].lng) > 1e-6
        );
      });

    const escById = new Map(escuelas.map((e) => [e.id, e]));
    const needsEscSync = SEED_ESCUELAS.some((seed) => {
      const current = escById.get(seed.id);
      if (!current) return true;
      return (
        current.nombre !== seed.nombre.slice(0, 160) ||
        current.direccion !== seed.direccion.slice(0, 160) ||
        current.departamento !== seed.departamento ||
        current.seccional !== seed.seccional.slice(0, 120) ||
        current.circuitoId !== seed.circuitoId ||
        Math.abs(current.lat - seed.lat) > 1e-6 ||
        Math.abs(current.lng - seed.lng) > 1e-6
      );
    });

    const needsDeptoBackfill =
      referentes.some((r) => !r.departamento) ||
      voluntarios.some((v) => !v.departamento) ||
      acciones.some((a) => !a.departamento);

    if (needsCircSync || needsEscSync || needsDeptoBackfill) {
      autoSeedAttempted.current = true;
      setSeeding(true);
      seedJujuyData(uid)
        .catch((err) => {
          setDataError(
            err instanceof Error
              ? err.message
              : 'No se pudo sincronizar la estructura electoral de Jujuy.'
          );
        })
        .finally(() => setSeeding(false));
    }
  }, [
    uid,
    isAdminProvincial,
    perfil?.rol,
    circLoaded,
    escLoaded,
    circuitos,
    escuelas,
    referentes,
    voluntarios,
    acciones,
  ]);

  const metricasPorCircuito = useMemo<CircuitoMetricas[]>(() => {
    return circuitos.map((circuito) => {
      const referente =
        referentes.find((r) => r.id === circuito.referenteId) ??
        referentes.find((r) => r.circuitoId === circuito.id) ??
        null;

      const volCircuito = voluntarios.filter((v) => v.circuitoId === circuito.id);
      const voluntariosActivos = volCircuito.filter((v) => v.activo).length;

      const accCircuito = acciones
        .filter((a) => a.circuitoId === circuito.id)
        .sort((a, b) => b.fecha.localeCompare(a.fecha));

      const accionesUltimos30Dias = accCircuito.filter(
        (a) => daysBetweenToday(a.fecha) <= 30
      ).length;

      const escCircuito = escuelas.filter((e) => e.circuitoId === circuito.id);
      const escuelasCount = escCircuito.length;
      const mesasCount = escCircuito.reduce((sum, e) => sum + e.cantidadMesas, 0);

      const { nivel, porcentaje } = calcularNivelCobertura(
        referente,
        voluntariosActivos,
        accionesUltimos30Dias
      );

      return {
        circuito,
        referente,
        voluntariosTotal: volCircuito.length,
        voluntariosActivos,
        accionesTotal: accCircuito.length,
        accionesUltimos30Dias,
        ultimaAccion: accCircuito[0] ?? null,
        nivelCobertura: nivel,
        porcentajeCobertura: porcentaje,
        escuelasCount,
        mesasCount,
      };
    });
  }, [circuitos, referentes, voluntarios, acciones, escuelas]);

  const triggerManualSeed = async () => {
    if (!uid || !isAdminProvincial) return;
    setSeeding(true);
    setDataError(null);
    try {
      await seedJujuyData(uid);
    } catch (err) {
      setDataError(
        err instanceof Error
          ? err.message
          : 'Error al sincronizar el padrón provincial.'
      );
    } finally {
      setSeeding(false);
    }
  };

  return {
    circuitos,
    escuelas,
    referentes,
    voluntarios,
    acciones,
    metricasPorCircuito,
    loadingData,
    seeding,
    dataError,
    triggerManualSeed,
  };
}
