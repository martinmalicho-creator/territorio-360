import { useMemo, useState, type FormEvent } from 'react';
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import {
  createVoluntario,
  deleteVoluntario,
  updateVoluntario,
} from '../services/firestoreService';
import type { Circuito, Voluntario } from '../types';

interface VoluntariosViewProps {
  voluntarios: Voluntario[];
  circuitos: Circuito[];
  isCoordinador: boolean;
  canManageDepartamento?: boolean;
  assignedCircuitoId: string | null;
  currentUid: string;
}

export function VoluntariosView({
  voluntarios,
  circuitos,
  isCoordinador,
  canManageDepartamento = false,
  assignedCircuitoId,
  currentUid,
}: VoluntariosViewProps) {
  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState<'todos' | 'activos' | 'inactivos'>('todos');
  const [filtroCircuito, setFiltroCircuito] = useState<string>('todos');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Voluntario | null>(null);
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [circuitoId, setCircuitoId] = useState('');
  const [tarea, setTarea] = useState('');
  const [activo, setActivo] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canChangeCircuito = isCoordinador || canManageDepartamento;
  const circuitosDisponibles = canChangeCircuito
    ? circuitos
    : circuitos.filter((c) => c.id === assignedCircuitoId);

  const circuitosMap = useMemo(() => {
    const map = new Map<string, Circuito>();
    for (const c of circuitos) map.set(c.id, c);
    return map;
  }, [circuitos]);

  const filtrados = useMemo(() => {
    const term = busqueda.trim().toLowerCase();
    return voluntarios.filter((v) => {
      if (filtroEstado === 'activos' && !v.activo) return false;
      if (filtroEstado === 'inactivos' && v.activo) return false;
      if (filtroCircuito !== 'todos' && v.circuitoId !== filtroCircuito) {
        return false;
      }
      if (term) {
        return (
          v.nombre.toLowerCase().includes(term) ||
          v.tarea.toLowerCase().includes(term) ||
          v.telefono.toLowerCase().includes(term)
        );
      }
      return true;
    });
  }, [voluntarios, filtroEstado, filtroCircuito, busqueda]);

  const openCreate = () => {
    setEditing(null);
    setNombre('');
    setTelefono('');
    setCircuitoId(circuitosDisponibles[0]?.id ?? '');
    setTarea('');
    setActivo(true);
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (vol: Voluntario) => {
    setEditing(vol);
    setNombre(vol.nombre);
    setTelefono(vol.telefono);
    setCircuitoId(vol.circuitoId);
    setTarea(vol.tarea);
    setActivo(vol.activo);
    setError(null);
    setModalOpen(true);
  };

  const handleToggleEstado = async (vol: Voluntario) => {
    const circ = circuitosMap.get(vol.circuitoId);
    await updateVoluntario(
      vol.id,
      {
        nombre: vol.nombre,
        telefono: vol.telefono,
        departamento:
          vol.departamento ?? circ?.departamento ?? 'Dr. Manuel Belgrano',
        circuitoId: vol.circuitoId,
        tarea: vol.tarea,
        activo: !vol.activo,
      },
      canChangeCircuito
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const circ = circuitosMap.get(circuitoId);
      const departamento = circ?.departamento ?? 'Dr. Manuel Belgrano';
      if (editing) {
        await updateVoluntario(
          editing.id,
          { nombre, telefono, departamento, circuitoId, tarea, activo },
          canChangeCircuito
        );
      } else {
        await createVoluntario(
          {
            nombre,
            telefono,
            departamento,
            circuitoId,
            tarea,
            activo,
            referenteUid: canChangeCircuito
              ? circ?.referenteUid ?? null
              : currentUid,
          },
          currentUid
        );
      }
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar voluntario.');
    } finally {
      setSaving(false);
    }
  };

  const canCreate = circuitosDisponibles.length > 0;

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#0C2340]/60 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar voluntario o tarea..."
              className="h-10 pl-9 pr-3 w-64 text-xs font-medium bg-white border-2 border-[#00AEEF] rounded-lg text-[#0C2340] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0C2340]"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg">
            {(
              [
                { id: 'todos', label: 'Todos' },
                { id: 'activos', label: 'Activos' },
                { id: 'inactivos', label: 'Inactivos' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFiltroEstado(tab.id)}
                className={`px-3 h-8 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  filtroEstado === tab.id
                    ? 'bg-[#0C2340] text-white'
                    : 'text-[#0C2340]/75 hover:text-[#0C2340]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filtrar voluntarios por circuito"
            value={filtroCircuito}
            onChange={(e) => setFiltroCircuito(e.target.value)}
            className="h-10 px-3 text-xs font-semibold bg-white border-2 border-[#00AEEF] rounded-lg text-[#0C2340] focus:outline-none focus:ring-2 focus:ring-[#0C2340]"
          >
            <option value="todos">Todos los circuitos</option>
            {circuitosDisponibles.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
        </div>

        {canCreate && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 h-10 px-5 bg-[#EE007C] hover:bg-[#d1006d] text-white font-display font-bold text-xs sm:text-sm rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            Nuevo voluntario
          </button>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtrados.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-[#0C2340]">
              Sin voluntarios para mostrar
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Ajustá los filtros o registrá un nuevo voluntario en el circuito.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-[#0C2340] text-xs font-semibold text-white">
                  <th className="py-3 px-4">Voluntario</th>
                  <th className="py-3 px-4">Contacto</th>
                  <th className="py-3 px-4">Circuito</th>
                  <th className="py-3 px-4">Tarea asignada</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filtrados.map((vol) => {
                  const circ = circuitosMap.get(vol.circuitoId);
                  return (
                    <tr
                      key={vol.id}
                      className="hover:bg-slate-50 transition-colors"
                    >
                      <td className="py-3 px-4 font-medium text-slate-900">
                        {vol.nombre}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700">
                        {vol.telefono}
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        {circ ? circ.nombre : vol.circuitoId}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 max-w-xs">
                        {vol.tarea}
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => handleToggleEstado(vol)}
                          className={`text-xs font-semibold cursor-pointer ${
                            vol.activo ? 'text-[#00AEEF]' : 'text-slate-500'
                          }`}
                        >
                          {vol.activo ? 'Activo' : 'Inactivo'}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEdit(vol)}
                            aria-label={`Editar ${vol.nombre}`}
                            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteVoluntario(vol.id)}
                            aria-label={`Eliminar ${vol.nombre}`}
                            className="p-2 text-slate-500 hover:text-red-700 rounded-lg hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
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

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <h2 className="text-lg font-semibold text-slate-900">
                {editing ? 'Editar voluntario' : 'Nuevo voluntario'}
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
                  Nombre completo
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Teléfono / WhatsApp
                </label>
                <input
                  type="text"
                  required
                  minLength={6}
                  maxLength={40}
                  value={telefono}
                  onChange={(e) => setTelefono(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Circuito asignado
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
                      {c.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Tarea asignada
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={200}
                  value={tarea}
                  onChange={(e) => setTarea(e.target.value)}
                  placeholder="Ej. Fiscalización de mesa y recorrida barrial"
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={activo}
                  onChange={(e) => setActivo(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                />
                Voluntario activo en campaña
              </label>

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
                  className="h-10 px-5 font-display font-bold text-sm text-white bg-[#EE007C] rounded-lg hover:bg-[#d1006d] disabled:opacity-50 cursor-pointer"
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
