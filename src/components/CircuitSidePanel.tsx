import { useState, type FormEvent } from 'react';
import {
  Calendar,
  Camera,
  Check,
  GraduationCap,
  Phone,
  Plus,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { getTerritorialPhotosForCircuito } from '../data/territorialPhotos';
import { updateVoluntario } from '../services/firestoreService';
import type {
  AccionTerritorial,
  CircuitoMetricas,
  EscuelaVotacion,
  NivelCobertura,
  Voluntario,
} from '../types';

interface CircuitSidePanelProps {
  metricas: CircuitoMetricas | null;
  voluntarios: Voluntario[];
  escuelas: EscuelaVotacion[];
  acciones: AccionTerritorial[];
  onClose: () => void;
  onOpenNewAction: (circuitoId: string) => void;
  onIrAEscuelas: () => void;
  isCoordinador: boolean;
  canEditCircuito: boolean;
}

const COBERTURA_TEXTO: Record<
  NivelCobertura,
  { label: string; colorClass: string }
> = {
  alta: { label: 'Cobertura alta', colorClass: 'text-[#00AEEF]' },
  media: { label: 'Cobertura media', colorClass: 'text-[#0C2340]' },
  sin_cobertura: { label: 'Urgente / Sin cobertura', colorClass: 'text-[#EE007C]' },
};

export function CircuitSidePanel({
  metricas,
  voluntarios,
  escuelas,
  acciones,
  onClose,
  onOpenNewAction,
  onIrAEscuelas,
  isCoordinador,
  canEditCircuito,
}: CircuitSidePanelProps) {
  const [editingVolId, setEditingVolId] = useState<string | null>(null);
  const [tareaDraft, setTareaDraft] = useState('');
  const [savingTask, setSavingTask] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  if (!metricas) return null;

  const {
    circuito,
    referente,
    voluntariosActivos,
    ultimaAccion,
    nivelCobertura,
    porcentajeCobertura,
  } = metricas;

  const cobertura = COBERTURA_TEXTO[nivelCobertura];
  const fotosTerritorio = getTerritorialPhotosForCircuito(circuito);

  const handleSaveTask = async (e: FormEvent, vol: Voluntario) => {
    e.preventDefault();
    if (!tareaDraft.trim()) return;
    setSavingTask(true);
    try {
      await updateVoluntario(
        vol.id,
        {
          nombre: vol.nombre,
          telefono: vol.telefono,
          departamento:
            vol.departamento ?? circuito.departamento ?? 'Dr. Manuel Belgrano',
          circuitoId: vol.circuitoId,
          tarea: tareaDraft.trim(),
          activo: vol.activo,
        },
        isCoordinador
      );
      setEditingVolId(null);
    } finally {
      setSavingTask(false);
    }
  };

  return (
    <aside className="w-full xl:w-[420px] shrink-0 bg-white border-2 border-[#00AEEF] rounded-xl flex flex-col max-h-[calc(100vh-8rem)] overflow-hidden">
      {/* Encabezado del circuito */}
      <div className="p-5 border-b border-slate-200 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500">
            Dpto. {circuito.departamento ?? circuito.localidad} · {circuito.seccion}
          </p>
          <h2 className="font-display font-bold text-lg text-[#0C2340] mt-1">
            {circuito.nombre}
          </h2>
          <p className={`text-xs font-semibold mt-1.5 ${cobertura.colorClass}`}>
            {cobertura.label} · {porcentajeCobertura}% avance
            {circuito.electoresEstimados
              ? ` · ${circuito.electoresEstimados.toLocaleString('es-AR')} electores · ${circuito.mesasEstimadas ?? 0} mesas`
              : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar panel del circuito"
          className="p-1.5 text-[#0C2340]/60 hover:text-[#0C2340] rounded-lg hover:bg-[#00AEEF]/10 shrink-0 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Contenido scrollable */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-200">
        {/* Métricas clave del circuito */}
        <div className="p-5 space-y-4">
          <div className="flex items-start gap-2.5 min-w-0">
            <UserCheck className="w-4 h-4 text-[#00AEEF] mt-0.5 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500">Referente asignado</p>
              <p className="text-sm font-semibold text-[#0C2340] mt-0.5">
                {referente ? referente.nombre : 'Sin referente asignado'}
              </p>
              {referente && (
                <p className="text-xs text-slate-600 mt-0.5 flex items-center gap-1.5">
                  <span>{referente.rol}</span>
                  <span aria-hidden="true">·</span>
                  <Phone className="w-3 h-3 text-[#0C2340]" />
                  <span className="tabular-nums font-medium">{referente.telefono}</span>
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-3 border-t border-slate-100">
            <div>
              <p className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-[#00AEEF]" />
                Voluntarios
              </p>
              <p className="font-display font-black text-2xl tabular-nums text-[#0C2340] mt-1">
                {voluntariosActivos}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
                <GraduationCap className="w-3.5 h-3.5 text-[#F8C300]" />
                Escuelas
              </p>
              <p className="font-display font-black text-2xl tabular-nums text-[#0C2340] mt-1">
                {escuelas.length}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-[#EE007C]" />
                Acciones
              </p>
              <p className="font-display font-black text-2xl tabular-nums text-[#0C2340] mt-1">
                {acciones.length}
              </p>
            </div>
          </div>

          <p className="text-xs text-slate-600 pt-1">
            Última acción:{' '}
            <span className="font-semibold text-[#0C2340]">
              {ultimaAccion
                ? `${ultimaAccion.tipo} · ${ultimaAccion.fecha}`
                : 'Sin registros todavía'}
            </span>
          </p>
        </div>

        {/* Sección de fotos reales de territorio */}
        <div className="p-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className="font-display font-bold text-sm text-[#0C2340] flex items-center gap-1.5">
              <Camera className="w-4 h-4 text-[#00AEEF]" />
              Fotos reales de territorio
            </h3>
            <span className="text-xs font-medium text-slate-500">
              {circuito.localidad}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {fotosTerritorio.map((foto) => {
              const hasFailed = failedImages[foto.id];
              return (
                <figure
                  key={foto.id}
                  className="bg-slate-50 border border-slate-200 rounded-lg overflow-hidden"
                >
                  <div className="aspect-[4/3] w-full bg-[#0C2340]/5 overflow-hidden">
                    {hasFailed ? (
                      <div className="w-full h-full flex flex-col items-center justify-center p-3 text-center bg-[#0C2340]/10 text-[#0C2340]">
                        <Camera className="w-5 h-5 text-[#00AEEF] mb-1.5" />
                        <span className="text-[11px] font-semibold leading-snug">
                          {foto.ubicacion}
                        </span>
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
                  <figcaption className="p-2.5">
                    <p className="text-xs font-semibold text-[#0C2340] leading-snug">
                      {foto.titulo}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1">
                      {foto.ubicacion} · {foto.fechaEtiqueta}
                    </p>
                  </figcaption>
                </figure>
              );
            })}
          </div>
        </div>

        {/* Escuelas de votación del circuito */}
        <div className="p-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className="font-display font-bold text-sm text-[#0C2340] flex items-center gap-1.5">
              <GraduationCap className="w-4 h-4 text-[#0C2340]" />
              Escuelas de votación ({escuelas.length})
            </h3>
            <button
              type="button"
              onClick={onIrAEscuelas}
              className="text-xs font-semibold text-[#00AEEF] hover:text-[#0C2340] whitespace-nowrap cursor-pointer"
            >
              Ver padrón
            </button>
          </div>

          {escuelas.length === 0 ? (
            <p className="text-xs text-slate-500">
              No hay establecimientos escolares cargados para este circuito.
            </p>
          ) : (
            <div className="space-y-2.5">
              {escuelas.map((esc) => (
                <div
                  key={esc.id}
                  className="p-3 bg-slate-50 border border-slate-200 rounded-lg"
                >
                  <p className="text-xs font-semibold text-[#0C2340]">
                    {esc.nombre}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Mesas{' '}
                    <span className="tabular-nums font-medium">
                      {esc.mesasDesde}–{esc.mesasHasta}
                    </span>{' '}
                    ({esc.cantidadMesas}) ·{' '}
                    <span className="tabular-nums font-medium">
                      {esc.electores.toLocaleString('es-AR')}
                    </span>{' '}
                    electores
                  </p>
                  <p
                    className={`text-xs font-semibold mt-1 flex items-center gap-1.5 ${
                      esc.estadoFiscales === 'Cubierta'
                        ? 'text-[#00AEEF]'
                        : esc.estadoFiscales === 'Parcial'
                        ? 'text-[#0C2340]'
                        : 'text-[#EE007C]'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full inline-block ${
                        esc.estadoFiscales === 'Cubierta'
                          ? 'bg-[#00AEEF]'
                          : esc.estadoFiscales === 'Parcial'
                          ? 'bg-[#F8C300]'
                          : 'bg-[#EE007C]'
                      }`}
                    />
                    Fiscales: {esc.estadoFiscales} ({esc.fiscalesAsignados})
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Voluntarios del circuito */}
        <div className="p-5">
          <h3 className="font-display font-bold text-sm text-[#0C2340] mb-3">
            Equipo de voluntarios ({voluntarios.length})
          </h3>

          {voluntarios.length === 0 ? (
            <p className="text-xs text-slate-500">
              Todavía no hay voluntarios asignados a este circuito.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {voluntarios.map((vol) => {
                const isEditing = editingVolId === vol.id;
                return (
                  <div key={vol.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#0C2340] truncate">
                          {vol.nombre}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {vol.activo ? 'Activo' : 'Inactivo'} ·{' '}
                          <span className="tabular-nums">{vol.telefono}</span>
                        </p>
                      </div>

                      {canEditCircuito && !isEditing && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingVolId(vol.id);
                            setTareaDraft(vol.tarea);
                          }}
                          className="text-xs font-semibold text-[#00AEEF] hover:text-[#0C2340] whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Asignar tarea
                        </button>
                      )}
                    </div>

                    {isEditing ? (
                      <form
                        onSubmit={(e) => handleSaveTask(e, vol)}
                        className="mt-2 flex items-center gap-2"
                      >
                        <input
                          type="text"
                          required
                          minLength={2}
                          maxLength={200}
                          value={tareaDraft}
                          onChange={(e) => setTareaDraft(e.target.value)}
                          className="flex-1 h-8 px-2.5 text-xs bg-white border-2 border-[#00AEEF] rounded-md text-[#0C2340] focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={savingTask}
                          aria-label="Guardar tarea"
                          className="h-8 px-2.5 bg-[#EE007C] text-white rounded-md hover:bg-[#d1006d] flex items-center justify-center cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingVolId(null)}
                          className="h-8 px-2 text-xs text-slate-500 hover:text-[#0C2340] cursor-pointer"
                        >
                          Cancelar
                        </button>
                      </form>
                    ) : (
                      <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                        {vol.tarea}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Historial de acciones territoriales */}
        <div className="p-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className="font-display font-bold text-sm text-[#0C2340]">
              Historial de acciones ({acciones.length})
            </h3>
            {canEditCircuito && (
              <button
                type="button"
                onClick={() => onOpenNewAction(circuito.id)}
                className="inline-flex items-center gap-1 h-8 px-3 bg-[#EE007C] hover:bg-[#d1006d] text-white font-display font-bold text-xs rounded-md whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Registrar acción
              </button>
            )}
          </div>

          {acciones.length === 0 ? (
            <div className="py-4 text-xs text-slate-500">
              No se registraron acciones territoriales en este circuito.
            </div>
          ) : (
            <div className="space-y-3">
              {acciones.map((acc) => (
                <div
                  key={acc.id}
                  className="p-3 bg-slate-50 border border-slate-200 rounded-lg"
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-1">
                    <span className="font-semibold text-[#0C2340]">
                      {acc.tipo}
                    </span>
                    <span className="tabular-nums">{acc.fecha}</span>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {acc.descripcion}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
