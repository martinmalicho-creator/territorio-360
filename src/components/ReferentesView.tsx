import { useMemo, useState, type FormEvent } from 'react';
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import {
  createReferente,
  deleteReferente,
  updateReferente,
} from '../services/firestoreService';
import type { Circuito, Referente, RolReferente } from '../types';

interface ReferentesViewProps {
  referentes: Referente[];
  circuitos: Circuito[];
  isCoordinador: boolean;
  canManageReferentes?: boolean;
  currentUid: string;
}

const ROLES_REFERENTE: RolReferente[] = [
  'Referente de circuito',
  'Coordinador de sección',
];

export function ReferentesView({
  referentes,
  circuitos,
  isCoordinador,
  canManageReferentes = false,
  currentUid,
}: ReferentesViewProps) {
  const canEdit = isCoordinador || canManageReferentes;
  const [busqueda, setBusqueda] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Referente | null>(null);

  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [email, setEmail] = useState('');
  const [circuitoId, setCircuitoId] = useState('');
  const [rol, setRol] = useState<RolReferente>('Referente de circuito');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const circuitosMap = useMemo(() => {
    const map = new Map<string, Circuito>();
    for (const c of circuitos) map.set(c.id, c);
    return map;
  }, [circuitos]);

  const filtrados = useMemo(() => {
    const term = busqueda.trim().toLowerCase();
    if (!term) return referentes;
    return referentes.filter((r) => {
      const circNombre = circuitosMap.get(r.circuitoId)?.nombre ?? '';
      return (
        r.nombre.toLowerCase().includes(term) ||
        r.telefono.toLowerCase().includes(term) ||
        circNombre.toLowerCase().includes(term)
      );
    });
  }, [referentes, busqueda, circuitosMap]);

  const openCreate = () => {
    setEditing(null);
    setNombre('');
    setTelefono('');
    setEmail('');
    setCircuitoId(circuitos[0]?.id ?? '');
    setRol('Referente de circuito');
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (ref: Referente) => {
    setEditing(ref);
    setNombre(ref.nombre);
    setTelefono(ref.telefono);
    setEmail(ref.email ?? '');
    setCircuitoId(ref.circuitoId);
    setRol(ref.rol);
    setError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const departamento =
        circuitosMap.get(circuitoId)?.departamento ?? 'Dr. Manuel Belgrano';
      if (editing) {
        await updateReferente(editing.id, {
          nombre,
          telefono,
          email: email || null,
          departamento,
          circuitoId,
          rol,
        });
      } else {
        await createReferente(
          { nombre, telefono, email, departamento, circuitoId, rol },
          currentUid
        );
      }
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar referente.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (ref: Referente) => {
    await deleteReferente(ref.id, ref.circuitoId);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative">
          <Search className="w-4 h-4 text-[#0C2340]/60 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar referente, teléfono o circuito..."
            className="h-10 pl-9 pr-3 w-full sm:w-72 text-xs font-medium bg-white border-2 border-[#00AEEF] rounded-lg text-[#0C2340] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0C2340]"
          />
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={openCreate}
            disabled={circuitos.length === 0}
            className="inline-flex items-center gap-2 h-10 px-5 bg-[#EE007C] hover:bg-[#d1006d] text-white font-display font-bold text-xs sm:text-sm rounded-lg disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            Nuevo referente
          </button>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtrados.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-[#0C2340]">
              No hay referentes registrados que coincidan con la búsqueda
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {canEdit
                ? 'Agregá un referente para asignarlo a un circuito electoral.'
                : 'Solo visualizás referentes de tu circuito asignado.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-[#0C2340] text-xs font-semibold text-white">
                  <th className="py-3 px-4">Nombre</th>
                  <th className="py-3 px-4">Teléfono</th>
                  <th className="py-3 px-4">Circuito asignado</th>
                  <th className="py-3 px-4">Rol territorial</th>
                  {canEdit && (
                    <th className="py-3 px-4 text-right">Acciones</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filtrados.map((ref) => {
                  const circ = circuitosMap.get(ref.circuitoId);
                  return (
                    <tr
                      key={ref.id}
                      className="hover:bg-slate-50 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-900">{ref.nombre}</p>
                        {ref.email && (
                          <p className="text-xs text-slate-500">{ref.email}</p>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700">
                        {ref.telefono}
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        {circ ? circ.nombre : ref.circuitoId}
                      </td>
                      <td className="py-3 px-4 text-xs font-medium text-slate-700">
                        {ref.rol}
                      </td>
                      {canEdit && (
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEdit(ref)}
                              aria-label={`Editar ${ref.nombre}`}
                              className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(ref)}
                              aria-label={`Eliminar ${ref.nombre}`}
                              className="p-2 text-slate-500 hover:text-red-700 rounded-lg hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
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

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <h2 className="text-lg font-semibold text-slate-900">
                {editing ? 'Editar referente' : 'Nuevo referente'}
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Teléfono
                  </label>
                  <input
                    type="text"
                    required
                    minLength={6}
                    maxLength={40}
                    value={telefono}
                    onChange={(e) => setTelefono(e.target.value)}
                    placeholder="+54 9 388 ..."
                    className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Correo (opcional)
                  </label>
                  <input
                    type="email"
                    maxLength={200}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Circuito asignado
                </label>
                <select
                  required
                  value={circuitoId}
                  onChange={(e) => setCircuitoId(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {circuitos.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre} ({c.localidad})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Rol
                </label>
                <select
                  required
                  value={rol}
                  onChange={(e) => setRol(e.target.value as RolReferente)}
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {ROLES_REFERENTE.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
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
