import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { createAccion } from '../services/firestoreService';
import type { Circuito, Referente, TipoAccion } from '../types';

interface ActionModalProps {
  open: boolean;
  onClose: () => void;
  circuitos: Circuito[];
  referentes: Referente[];
  defaultCircuitoId?: string | null;
  currentUid: string;
  isCoordinador: boolean;
  isCoordDepartamento?: boolean;
  assignedCircuitoId: string | null;
}

const TIPOS_ACCION: TipoAccion[] = [
  'Recorrida',
  'Reunión',
  'Acto',
  'Reparto de material',
];

export function ActionModal({
  open,
  onClose,
  circuitos,
  referentes,
  defaultCircuitoId,
  currentUid,
  isCoordinador,
  isCoordDepartamento = false,
  assignedCircuitoId,
}: ActionModalProps) {
  const [circuitoId, setCircuitoId] = useState('');
  const [tipo, setTipo] = useState<TipoAccion>('Recorrida');
  const [fecha, setFecha] = useState(() => new Date().toISOString().slice(0, 10));
  const [referenteId, setReferenteId] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const circuitosDisponibles =
    isCoordinador || isCoordDepartamento
      ? circuitos
      : circuitos.filter((c) => c.id === assignedCircuitoId);

  useEffect(() => {
    if (!open) return;
    const initialCirc =
      defaultCircuitoId &&
      circuitosDisponibles.some((c) => c.id === defaultCircuitoId)
        ? defaultCircuitoId
        : circuitosDisponibles[0]?.id ?? '';
    setCircuitoId(initialCirc);
    setTipo('Recorrida');
    setFecha(new Date().toISOString().slice(0, 10));
    setDescripcion('');
    setError(null);
  }, [open, defaultCircuitoId, circuitosDisponibles.length]);

  useEffect(() => {
    if (!circuitoId) return;
    const circ = circuitos.find((c) => c.id === circuitoId);
    const matchingRef =
      referentes.find((r) => r.id === circ?.referenteId) ??
      referentes.find((r) => r.circuitoId === circuitoId) ??
      referentes[0];
    setReferenteId(matchingRef?.id ?? '');
  }, [circuitoId, circuitos, referentes]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!circuitoId) {
      setError('Seleccioná un circuito electoral.');
      return;
    }
    const effectiveReferenteId = referenteId || 'coord-general';
    const refObj = referentes.find((r) => r.id === effectiveReferenteId);
    const circObj = circuitos.find((c) => c.id === circuitoId);

    setSaving(true);
    setError(null);
    try {
      await createAccion(
        {
          departamento: circObj?.departamento ?? 'Dr. Manuel Belgrano',
          circuitoId,
          tipo,
          fecha,
          descripcion,
          referenteId: effectiveReferenteId,
          referenteUid: refObj?.usuarioUid ?? circObj?.referenteUid ?? currentUid,
        },
        currentUid
      );
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo guardar la acción.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0C2340]/70">
      <div className="bg-white border-2 border-[#00AEEF] rounded-xl w-full max-w-lg p-6">
        <div className="flex items-center justify-between pb-4 border-b border-slate-200">
          <h2 className="font-display font-bold text-lg text-[#0C2340]">
            Registrar acción territorial
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Circuito electoral
              </label>
              <select
                required
                value={circuitoId}
                onChange={(e) => setCircuitoId(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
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
                Tipo de acción
              </label>
              <select
                required
                value={tipo}
                onChange={(e) => setTipo(e.target.value as TipoAccion)}
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {TIPOS_ACCION.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Fecha
              </label>
              <input
                type="date"
                required
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Referente responsable
              </label>
              <select
                value={referenteId}
                onChange={(e) => setReferenteId(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {referentes.length === 0 ? (
                  <option value="coord-general">Coordinación General</option>
                ) : (
                  referentes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.nombre}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Descripción de la actividad
            </label>
            <textarea
              required
              minLength={3}
              maxLength={500}
              rows={3}
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Ej. Caminata por Av. Almirante Brown, diálogo con vecinos y entrega de material."
              className="w-full p-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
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
              onClick={onClose}
              className="h-10 px-4 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-10 px-5 font-display font-bold text-sm text-white bg-[#EE007C] rounded-lg hover:bg-[#d1006d] disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Guardando...' : 'Guardar acción'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
