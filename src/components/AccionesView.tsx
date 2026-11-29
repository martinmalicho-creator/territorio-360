import { useMemo, useState } from 'react';
import { Camera, Plus, Search, Trash2 } from 'lucide-react';
import { TERRITORIAL_GALLERY } from '../data/territorialPhotos';
import { deleteAccion } from '../services/firestoreService';
import type {
  AccionTerritorial,
  Circuito,
  Referente,
  TipoAccion,
} from '../types';

interface AccionesViewProps {
  acciones: AccionTerritorial[];
  circuitos: Circuito[];
  referentes: Referente[];
  isCoordinador: boolean;
  canCreateAction: boolean;
  onOpenNewAction: (circuitoId?: string | null) => void;
}

const TIPOS: ('Todos' | TipoAccion)[] = [
  'Todos',
  'Recorrida',
  'Reunión',
  'Acto',
  'Reparto de material',
];

export function AccionesView({
  acciones,
  circuitos,
  referentes,
  isCoordinador,
  canCreateAction,
  onOpenNewAction,
}: AccionesViewProps) {
  const [busqueda, setBusqueda] = useState('');
  const [tipoFiltro, setTipoFiltro] = useState<'Todos' | TipoAccion>('Todos');
  const [circuitoFiltro, setCircuitoFiltro] = useState('todos');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const circuitosMap = useMemo(() => {
    const map = new Map<string, Circuito>();
    for (const c of circuitos) map.set(c.id, c);
    return map;
  }, [circuitos]);

  const referentesMap = useMemo(() => {
    const map = new Map<string, Referente>();
    for (const r of referentes) map.set(r.id, r);
    return map;
  }, [referentes]);

  const resumenAcciones = useMemo(() => {
    const now = new Date();
    const ultimos30 = acciones.filter((a) => {
      const target = new Date(`${a.fecha}T12:00:00`);
      return Math.floor((now.getTime() - target.getTime()) / 86400000) <= 30;
    }).length;
    const circuitosActivos = new Set(acciones.map((a) => a.circuitoId)).size;
    return {
      total: acciones.length,
      ultimos30,
      circuitosActivos,
    };
  }, [acciones]);

  const filtradas = useMemo(() => {
    const term = busqueda.trim().toLowerCase();
    return acciones.filter((a) => {
      if (tipoFiltro !== 'Todos' && a.tipo !== tipoFiltro) return false;
      if (circuitoFiltro !== 'todos' && a.circuitoId !== circuitoFiltro) {
        return false;
      }
      if (term) {
        const circNombre = circuitosMap.get(a.circuitoId)?.nombre ?? '';
        const refNombre = referentesMap.get(a.referenteId)?.nombre ?? '';
        return (
          a.descripcion.toLowerCase().includes(term) ||
          circNombre.toLowerCase().includes(term) ||
          refNombre.toLowerCase().includes(term)
        );
      }
      return true;
    });
  }, [acciones, tipoFiltro, circuitoFiltro, busqueda, circuitosMap, referentesMap]);

  return (
    <div className="space-y-6">
      {/* Cajas de Cifras de acciones de campo */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 border-l-[5px] border-l-[#00AEEF] rounded-xl p-5">
          <p className="text-xs font-semibold text-[#0C2340]/70">
            Acciones territoriales registradas
          </p>
          <p className="font-display font-black text-3xl tabular-nums text-[#0C2340] mt-1.5">
            {resumenAcciones.total}
          </p>
          <p className="text-xs text-slate-600 mt-1.5">
            Historial acumulado de recorridas, reuniones y actos
          </p>
        </div>

        <div className="bg-white border border-slate-200 border-l-[5px] border-l-[#F8C300] rounded-xl p-5">
          <p className="text-xs font-semibold text-[#0C2340]/70">
            Actividad en los últimos 30 días
          </p>
          <p className="font-display font-black text-3xl tabular-nums text-[#0C2340] mt-1.5">
            {resumenAcciones.ultimos30}
          </p>
          <p className="text-xs text-slate-600 mt-1.5">
            Despliegue operativo reciente por circuito
          </p>
        </div>

        <div className="bg-white border border-slate-200 border-l-[5px] border-l-[#EE007C] rounded-xl p-5">
          <p className="text-xs font-semibold text-[#0C2340]/70">
            Circuitos con despliegue activo
          </p>
          <p className="font-display font-black text-3xl tabular-nums text-[#0C2340] mt-1.5">
            {resumenAcciones.circuitosActivos}
          </p>
          <p className="text-xs text-slate-600 mt-1.5">
            Sobre {circuitos.length} circuitos provinciales cargados
          </p>
        </div>
      </div>

      {/* Barra de filtros con bordes 2px #00AEEF y botón principal #EE007C */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#0C2340]/60 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar descripción, circuito o referente..."
              className="h-10 pl-9 pr-3 w-64 text-xs font-medium bg-white border-2 border-[#00AEEF] rounded-lg text-[#0C2340] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0C2340]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg">
            {TIPOS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTipoFiltro(t)}
                className={`px-3 h-8 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  tipoFiltro === t
                    ? 'bg-[#0C2340] text-white'
                    : 'text-[#0C2340]/75 hover:text-[#0C2340]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <select
            aria-label="Filtrar acciones por circuito"
            value={circuitoFiltro}
            onChange={(e) => setCircuitoFiltro(e.target.value)}
            className="h-10 px-3 text-xs font-semibold bg-white border-2 border-[#00AEEF] rounded-lg text-[#0C2340] focus:outline-none focus:ring-2 focus:ring-[#0C2340]"
          >
            <option value="todos">Todos los circuitos</option>
            {circuitos.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
        </div>

        {canCreateAction && (
          <button
            type="button"
            onClick={() => onOpenNewAction(null)}
            className="inline-flex items-center gap-2 h-10 px-5 bg-[#EE007C] hover:bg-[#d1006d] text-white font-display font-bold text-xs sm:text-sm rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            Registrar acción
          </button>
        )}
      </div>

      {/* Tabla principal de acciones */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtradas.length === 0 ? (
          <div className="p-10 text-center">
            <p className="font-display font-bold text-sm text-[#0C2340]">
              No hay acciones territoriales registradas con este filtro
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Registrá recorridas, reuniones, actos o reparto de material desde el botón magenta superior.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-[#0C2340] text-xs font-semibold text-white">
                  <th className="py-3 px-4">Fecha</th>
                  <th className="py-3 px-4">Tipo</th>
                  <th className="py-3 px-4">Circuito</th>
                  <th className="py-3 px-4">Referente</th>
                  <th className="py-3 px-4">Descripción</th>
                  {isCoordinador && (
                    <th className="py-3 px-4 text-right">Eliminar</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filtradas.map((acc) => {
                  const circ = circuitosMap.get(acc.circuitoId);
                  const ref = referentesMap.get(acc.referenteId);
                  return (
                    <tr
                      key={acc.id}
                      className="hover:bg-[#00AEEF]/5 transition-colors"
                    >
                      <td className="py-3 px-4 tabular-nums text-xs font-medium text-slate-600 whitespace-nowrap">
                        {acc.fecha}
                      </td>
                      <td className="py-3 px-4 font-semibold text-[#0C2340] whitespace-nowrap">
                        {acc.tipo}
                      </td>
                      <td className="py-3 px-4 text-[#0C2340] font-medium">
                        {circ ? circ.nombre : acc.circuitoId}
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        {ref ? ref.nombre : 'Coordinación General'}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 max-w-md leading-relaxed">
                        {acc.descripcion}
                      </td>
                      {isCoordinador && (
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => deleteAccion(acc.id)}
                            aria-label="Eliminar acción"
                            className="p-2 text-slate-500 hover:text-[#EE007C] rounded-lg hover:bg-[#EE007C]/10 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Registro fotográfico territorial por región */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="font-display font-bold text-base text-[#0C2340] flex items-center gap-2">
              <Camera className="w-4 h-4 text-[#00AEEF]" />
              Registro fotográfico de trabajo en territorio
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Cobertura documental de recorridas, reuniones y fiscalización en Valles, Ramal, Quebrada y Puna.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {TERRITORIAL_GALLERY.map((foto) => (
            <figure
              key={foto.id}
              className="bg-slate-50 border border-slate-200 rounded-lg overflow-hidden"
            >
              <div className="aspect-[4/3] w-full bg-[#0C2340]/5 overflow-hidden">
                {failedImages[foto.id] ? (
                  <div className="w-full h-full flex flex-col items-center justify-center p-3 text-center bg-[#0C2340]/10 text-[#0C2340]">
                    <Camera className="w-5 h-5 text-[#00AEEF] mb-1" />
                    <span className="text-xs font-semibold">{foto.ubicacion}</span>
                  </div>
                ) : (
                  <img
                    src={foto.src}
                    alt={foto.alt}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedImages((prev) => ({ ...prev, [foto.id]: true }))
                    }
                    className="w-full h-full object-cover"
                  />
                )}
              </div>
              <figcaption className="p-3">
                <p className="text-xs font-semibold text-[#0C2340] leading-snug">
                  {foto.titulo}
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  {foto.ubicacion}
                </p>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>
    </div>
  );
}
