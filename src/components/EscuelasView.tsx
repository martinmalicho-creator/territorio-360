import { useMemo, useState, type FormEvent } from 'react';
import { MapPin, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { DEPARTAMENTOS_JUJUY } from '../data/jujuyCircuitsSeed';
import {
  createEscuela,
  deleteEscuela,
  updateEscuela,
} from '../services/firestoreService';
import type {
  Circuito,
  DepartamentoJujuy,
  EscuelaVotacion,
  EstadoFiscales,
} from '../types';

interface EscuelasViewProps {
  escuelas: EscuelaVotacion[];
  circuitos: Circuito[];
  isCoordinador: boolean;
  isSuperAdmin?: boolean;
  canManageDepartamento?: boolean;
  assignedCircuitoId: string | null;
  currentUid: string;
  onVerEscuelaEnMapa: (escuela: EscuelaVotacion) => void;
}

const ESTADOS_FISCALES: EstadoFiscales[] = [
  'Cubierta',
  'Parcial',
  'Sin fiscales',
];

export function EscuelasView({
  escuelas,
  circuitos,
  isCoordinador,
  isSuperAdmin = false,
  canManageDepartamento = false,
  assignedCircuitoId,
  currentUid,
  onVerEscuelaEnMapa,
}: EscuelasViewProps) {
  const [busqueda, setBusqueda] = useState('');
  const [departamentoFiltro, setDepartamentoFiltro] = useState<string>('todos');
  const [estadoFiltro, setEstadoFiltro] = useState<'todos' | EstadoFiscales>('todos');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<EscuelaVotacion | null>(null);

  const [nombre, setNombre] = useState('');
  const [direccion, setDireccion] = useState('');
  const [circuitoId, setCircuitoId] = useState('');
  const [mesasDesde, setMesasDesde] = useState(1);
  const [mesasHasta, setMesasHasta] = useState(10);
  const [electores, setElectores] = useState(3500);
  const [estadoFiscales, setEstadoFiscales] = useState<EstadoFiscales>('Parcial');
  const [fiscalesAsignados, setFiscalesAsignados] = useState(0);
  const [responsableNombre, setResponsableNombre] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const circuitosDisponibles =
    isCoordinador || canManageDepartamento
      ? circuitos
      : circuitos.filter((c) => c.id === assignedCircuitoId);

  const circuitosMap = useMemo(() => {
    const map = new Map<string, Circuito>();
    for (const c of circuitos) map.set(c.id, c);
    return map;
  }, [circuitos]);

  const resumen = useMemo(() => {
    const totalEscuelas = escuelas.length;
    const totalMesas = escuelas.reduce((s, e) => s + e.cantidadMesas, 0);
    const totalElectores = escuelas.reduce((s, e) => s + e.electores, 0);
    const cubiertas = escuelas.filter((e) => e.estadoFiscales === 'Cubierta').length;
    const sinFiscales = escuelas.filter(
      (e) => e.estadoFiscales === 'Sin fiscales'
    ).length;
    return { totalEscuelas, totalMesas, totalElectores, cubiertas, sinFiscales };
  }, [escuelas]);

  const filtradas = useMemo(() => {
    const term = busqueda.trim().toLowerCase();
    return escuelas.filter((e) => {
      if (
        departamentoFiltro !== 'todos' &&
        e.departamento !== departamentoFiltro
      ) {
        return false;
      }
      if (estadoFiltro !== 'todos' && e.estadoFiscales !== estadoFiltro) {
        return false;
      }
      if (term) {
        const circNombre = circuitosMap.get(e.circuitoId)?.nombre ?? '';
        return (
          e.nombre.toLowerCase().includes(term) ||
          e.direccion.toLowerCase().includes(term) ||
          e.seccional.toLowerCase().includes(term) ||
          circNombre.toLowerCase().includes(term)
        );
      }
      return true;
    });
  }, [escuelas, departamentoFiltro, estadoFiltro, busqueda, circuitosMap]);

  const openCreate = () => {
    setEditing(null);
    setNombre('');
    setDireccion('');
    setCircuitoId(circuitosDisponibles[0]?.id ?? '');
    setMesasDesde(1);
    setMesasHasta(10);
    setElectores(3400);
    setEstadoFiscales('Parcial');
    setFiscalesAsignados(0);
    setResponsableNombre('');
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (esc: EscuelaVotacion) => {
    setEditing(esc);
    setNombre(esc.nombre);
    setDireccion(esc.direccion);
    setCircuitoId(esc.circuitoId);
    setMesasDesde(esc.mesasDesde);
    setMesasHasta(esc.mesasHasta);
    setElectores(esc.electores);
    setEstadoFiscales(esc.estadoFiscales);
    setFiscalesAsignados(esc.fiscalesAsignados);
    setResponsableNombre(esc.responsableNombre ?? '');
    setError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const circ = circuitosMap.get(circuitoId);
    if (!circ) {
      setError('Seleccioná un circuito válido.');
      return;
    }

    const puntos = circ.geojson?.puntos ?? [];
    const avgLat =
      puntos.length > 0
        ? puntos.reduce((s, p) => s + p.lat, 0) / puntos.length
        : -24.1858;
    const avgLng =
      puntos.length > 0
        ? puntos.reduce((s, p) => s + p.lng, 0) / puntos.length
        : -65.2995;

    const departamento: DepartamentoJujuy =
      circ.departamento ?? 'Dr. Manuel Belgrano';

    setSaving(true);
    setError(null);
    try {
      if (editing) {
        const sameCircuito = editing.circuitoId === circuitoId;
        await updateEscuela(
          editing.id,
          {
            nombre,
            direccion,
            departamento,
            seccional: circ.seccion,
            circuitoId,
            mesasDesde,
            mesasHasta,
            electores,
            lat: sameCircuito ? editing.lat : Number(avgLat.toFixed(5)),
            lng: sameCircuito ? editing.lng : Number(avgLng.toFixed(5)),
            estadoFiscales,
            fiscalesAsignados,
            responsableNombre: responsableNombre || null,
          },
          isCoordinador
        );
      } else {
        await createEscuela(
          {
            nombre,
            direccion,
            departamento,
            seccional: circ.seccion,
            circuitoId,
            mesasDesde,
            mesasHasta,
            electores,
            lat: Number(avgLat.toFixed(5)),
            lng: Number(avgLng.toFixed(5)),
            estadoFiscales,
            fiscalesAsignados,
            responsableNombre: responsableNombre || null,
          },
          currentUid
        );
      }
      setModalOpen(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo guardar la escuela.'
      );
    } finally {
      setSaving(false);
    }
  };

  const canCreate = circuitosDisponibles.length > 0;

  return (
    <div className="space-y-6">
      {/* Métricas generales de escuelas y mesas */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 border-l-[5px] border-l-[#00AEEF] rounded-xl p-5">
          <p className="text-xs font-semibold text-[#0C2340]/70">
            Escuelas de votación
          </p>
          <p className="font-display font-black text-3xl tabular-nums text-[#0C2340] mt-1.5">
            {resumen.totalEscuelas}
          </p>
        </div>
        <div className="bg-white border border-slate-200 border-l-[5px] border-l-[#0C2340] rounded-xl p-5">
          <p className="text-xs font-semibold text-[#0C2340]/70">Mesas habilitadas</p>
          <p className="font-display font-black text-3xl tabular-nums text-[#0C2340] mt-1.5">
            {resumen.totalMesas}
          </p>
        </div>
        <div className="bg-white border border-slate-200 border-l-[5px] border-l-[#F8C300] rounded-xl p-5">
          <p className="text-xs font-semibold text-[#0C2340]/70">
            Electores en escuelas
          </p>
          <p className="font-display font-black text-3xl tabular-nums text-[#0C2340] mt-1.5">
            {resumen.totalElectores.toLocaleString('es-AR')}
          </p>
        </div>
        <div className="bg-white border border-slate-200 border-l-[5px] border-l-[#EE007C] rounded-xl p-5">
          <p className="text-xs font-semibold text-[#0C2340]/70">
            Cubiertas / Urgentes
          </p>
          <p className="font-display font-black text-3xl tabular-nums text-[#0C2340] mt-1.5">
            <span className="text-[#00AEEF]">{resumen.cubiertas}</span>
            <span className="text-slate-300 font-normal"> / </span>
            <span className="text-[#EE007C]">{resumen.sinFiscales}</span>
          </p>
        </div>
      </div>

      {/* Filtros y acción */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#0C2340]/60 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar escuela, dirección o circuito..."
              className="h-10 pl-9 pr-3 w-64 text-xs font-medium bg-white border-2 border-[#00AEEF] rounded-lg text-[#0C2340] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0C2340]"
            />
          </div>

          <select
            aria-label="Filtrar escuelas por departamento"
            value={departamentoFiltro}
            onChange={(e) => setDepartamentoFiltro(e.target.value)}
            className="h-10 px-3 text-xs font-semibold bg-white border-2 border-[#00AEEF] rounded-lg text-[#0C2340] focus:outline-none focus:ring-2 focus:ring-[#0C2340]"
          >
            <option value="todos">Todos los departamentos</option>
            {DEPARTAMENTOS_JUJUY.map((d) => (
              <option key={d.departamento} value={d.departamento}>
                {d.departamento}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg">
            {(['todos', 'Cubierta', 'Parcial', 'Sin fiscales'] as const).map(
              (est) => (
                <button
                  key={est}
                  type="button"
                  onClick={() => setEstadoFiltro(est)}
                  className={`px-3 h-8 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    estadoFiltro === est
                      ? 'bg-[#0C2340] text-white'
                      : 'text-[#0C2340]/75 hover:text-[#0C2340]'
                  }`}
                >
                  {est === 'todos' ? 'Todas' : est}
                </button>
              )
            )}
          </div>
        </div>

        {canCreate && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 h-10 px-5 bg-[#EE007C] hover:bg-[#d1006d] text-white font-display font-bold text-xs sm:text-sm rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            Nueva escuela
          </button>
        )}
      </div>

      {/* Tabla de Escuelas de Votación */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtradas.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No se encontraron establecimientos escolares con los filtros actuales.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-[#0C2340] text-xs font-semibold text-white">
                  <th className="py-3 px-4">Establecimiento</th>
                  <th className="py-3 px-4">Departamento · Seccional</th>
                  <th className="py-3 px-4">Circuito</th>
                  <th className="py-3 px-4 text-right">Mesas</th>
                  <th className="py-3 px-4 text-right">Electores</th>
                  <th className="py-3 px-4">Fiscalización</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filtradas.map((esc) => {
                  const circ = circuitosMap.get(esc.circuitoId);
                  const canEditRow =
                    isCoordinador ||
                    canManageDepartamento ||
                    assignedCircuitoId === esc.circuitoId;
                  return (
                    <tr
                      key={esc.id}
                      className="hover:bg-slate-50 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-900">
                          {esc.nombre}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {esc.direccion}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700">
                        <p className="font-medium text-slate-900">
                          {esc.departamento}
                        </p>
                        <p className="text-slate-500 mt-0.5">{esc.seccional}</p>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700">
                        {circ ? circ.nombre : esc.circuitoId}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-800 whitespace-nowrap">
                        <p className="font-semibold">{esc.cantidadMesas} mesas</p>
                        <p className="text-slate-500">
                          {esc.mesasDesde}–{esc.mesasHasta}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-800">
                        {esc.electores.toLocaleString('es-AR')}
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <p
                          className={`font-semibold flex items-center gap-1.5 ${
                            esc.estadoFiscales === 'Cubierta'
                              ? 'text-[#00AEEF]'
                              : esc.estadoFiscales === 'Parcial'
                              ? 'text-[#0C2340]'
                              : 'text-[#EE007C]'
                          }`}
                        >
                          <span
                            className={`w-2.5 h-2.5 rounded-full inline-block ${
                              esc.estadoFiscales === 'Cubierta'
                                ? 'bg-[#00AEEF]'
                                : esc.estadoFiscales === 'Parcial'
                                ? 'bg-[#F8C300]'
                                : 'bg-[#EE007C]'
                            }`}
                          />
                          {esc.estadoFiscales} ·{' '}
                          <span className="tabular-nums">
                            {esc.fiscalesAsignados}
                          </span>{' '}
                          fiscales
                        </p>
                        {esc.responsableNombre && (
                          <p className="text-slate-500 mt-0.5">
                            Resp.: {esc.responsableNombre}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onVerEscuelaEnMapa(esc)}
                            title="Ver escuela en el mapa"
                            className="p-2 text-[#0C2340] hover:bg-[#00AEEF]/10 rounded-lg cursor-pointer"
                          >
                            <MapPin className="w-4 h-4" />
                          </button>
                          {canEditRow && (
                            <button
                              type="button"
                              onClick={() => openEdit(esc)}
                              aria-label={`Editar ${esc.nombre}`}
                              className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                          )}
                          {isSuperAdmin && (
                            <button
                              type="button"
                              onClick={() => deleteEscuela(esc.id)}
                              aria-label={`Eliminar ${esc.nombre}`}
                              className="p-2 text-slate-500 hover:text-red-700 rounded-lg hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal de Escuela */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <h2 className="text-lg font-semibold text-slate-900">
                {editing ? 'Editar escuela de votación' : 'Nueva escuela de votación'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Nombre de la escuela / establecimiento
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={160}
                  disabled={Boolean(editing && !isCoordinador)}
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:bg-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Dirección
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={160}
                  disabled={Boolean(editing && !isCoordinador)}
                  value={direccion}
                  onChange={(e) => setDireccion(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:bg-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Circuito electoral
                </label>
                <select
                  required
                  disabled={Boolean(editing && !isCoordinador)}
                  value={circuitoId}
                  onChange={(e) => setCircuitoId(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:bg-slate-100"
                >
                  {circuitosDisponibles.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre} ({c.departamento ?? c.localidad})
                    </option>
                  ))}
                </select>
                {circuitosMap.get(circuitoId) && (
                  <p className="mt-1.5 text-xs text-slate-500">
                    Departamento: {circuitosMap.get(circuitoId)?.departamento ?? 'Dr. Manuel Belgrano'} · Localidad: {circuitosMap.get(circuitoId)?.localidad} · {circuitosMap.get(circuitoId)?.seccion}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Mesa desde
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    disabled={Boolean(editing && !isCoordinador)}
                    value={mesasDesde}
                    onChange={(e) => setMesasDesde(Number(e.target.value))}
                    className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Mesa hasta
                  </label>
                  <input
                    type="number"
                    required
                    min={mesasDesde}
                    disabled={Boolean(editing && !isCoordinador)}
                    value={mesasHasta}
                    onChange={(e) => setMesasHasta(Number(e.target.value))}
                    className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Electores
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    disabled={Boolean(editing && !isCoordinador)}
                    value={electores}
                    onChange={(e) => setElectores(Number(e.target.value))}
                    className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:bg-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Estado de fiscales
                  </label>
                  <select
                    required
                    value={estadoFiscales}
                    onChange={(e) =>
                      setEstadoFiscales(e.target.value as EstadoFiscales)
                    }
                    className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    {ESTADOS_FISCALES.map((est) => (
                      <option key={est} value={est}>
                        {est}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Fiscales asignados
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    max={500}
                    value={fiscalesAsignados}
                    onChange={(e) =>
                      setFiscalesAsignados(Number(e.target.value))
                    }
                    className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Fiscal general / responsable de escuela (opcional)
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={responsableNombre}
                  onChange={(e) => setResponsableNombre(e.target.value)}
                  placeholder="Nombre del fiscal general asignado"
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              {error && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
                  {error}
                </p>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-10 px-4 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-10 px-5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Guardando...' : 'Guardar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
