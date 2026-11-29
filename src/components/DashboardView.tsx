import { useMemo } from 'react';
import { ArrowUpRight, MapPin } from 'lucide-react';
import type {
  AccionTerritorial,
  CircuitoMetricas,
  TipoAccion,
  Voluntario,
} from '../types';

interface DashboardViewProps {
  metricas: CircuitoMetricas[];
  voluntarios: Voluntario[];
  acciones: AccionTerritorial[];
  onVerCircuitoEnMapa: (circuitoId: string) => void;
  onRegistrarAccion: (circuitoId: string) => void;
  canCreateAction: boolean;
}

const TIPOS_ORDENADOS: { tipo: TipoAccion; color: string }[] = [
  { tipo: 'Recorrida', color: '#00AEEF' },
  { tipo: 'Reunión', color: '#0C2340' },
  { tipo: 'Acto', color: '#EE007C' },
  { tipo: 'Reparto de material', color: '#F8C300' },
];

function daysAgo(isoDate: string): number {
  const now = new Date();
  const d = new Date(`${isoDate}T12:00:00`);
  return Math.floor((now.getTime() - d.getTime()) / (1000 * 60 * 60 * 24));
}

export function DashboardView({
  metricas,
  voluntarios,
  acciones,
  onVerCircuitoEnMapa,
  onRegistrarAccion,
  canCreateAction,
}: DashboardViewProps) {
  const resumen = useMemo(() => {
    const cubiertos = metricas.filter(
      (m) => m.nivelCobertura !== 'sin_cobertura'
    ).length;
    const coberturaAlta = metricas.filter(
      (m) => m.nivelCobertura === 'alta'
    ).length;
    const sinCobertura = metricas.filter(
      (m) => m.nivelCobertura === 'sin_cobertura'
    ).length;
    const voluntariosActivos = voluntarios.filter((v) => v.activo).length;
    const accionesSemana = acciones.filter((a) => daysAgo(a.fecha) <= 7).length;

    return {
      cubiertos,
      totalCircuitos: metricas.length,
      coberturaAlta,
      sinCobertura,
      voluntariosActivos,
      totalVoluntarios: voluntarios.length,
      accionesSemana,
    };
  }, [metricas, voluntarios, acciones]);

  const accionesPorTipo30Dias = useMemo(() => {
    const ultimos30 = acciones.filter((a) => daysAgo(a.fecha) <= 30);
    const counts = new Map<TipoAccion, number>();
    for (const item of TIPOS_ORDENADOS) {
      counts.set(item.tipo, 0);
    }
    for (const acc of ultimos30) {
      counts.set(acc.tipo, (counts.get(acc.tipo) ?? 0) + 1);
    }
    const maxVal = Math.max(1, ...Array.from(counts.values()));
    return TIPOS_ORDENADOS.map((item) => ({
      tipo: item.tipo,
      color: item.color,
      cantidad: counts.get(item.tipo) ?? 0,
      porcentajeAncho: Math.round(((counts.get(item.tipo) ?? 0) / maxVal) * 100),
    }));
  }, [acciones]);

  const circuitosPrioritarios = useMemo(() => {
    return [...metricas]
      .sort((a, b) => {
        if (a.porcentajeCobertura !== b.porcentajeCobertura) {
          return a.porcentajeCobertura - b.porcentajeCobertura;
        }
        return a.circuito.numero - b.circuito.numero;
      })
      .slice(0, 8);
  }, [metricas]);

  return (
    <div className="space-y-6">
      {/* Cajas de Cifras estratégicas */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-white border border-slate-200 border-l-[5px] border-l-[#00AEEF] rounded-xl p-6">
          <p className="text-xs font-semibold text-[#0C2340]/70">
            Total de circuitos cubiertos
          </p>
          <p className="font-display font-black text-4xl tabular-nums text-[#0C2340] mt-2">
            {resumen.cubiertos}
            <span className="text-lg font-bold text-slate-400">
              {' '}
              / {resumen.totalCircuitos}
            </span>
          </p>
          <p className="text-xs text-slate-600 mt-2">
            {resumen.coberturaAlta} con cobertura alta en la provincia
          </p>
        </div>

        <div className="bg-white border border-slate-200 border-l-[5px] border-l-[#F8C300] rounded-xl p-6">
          <p className="text-xs font-semibold text-[#0C2340]/70">
            Total de voluntarios activos
          </p>
          <p className="font-display font-black text-4xl tabular-nums text-[#0C2340] mt-2">
            {resumen.voluntariosActivos}
          </p>
          <p className="text-xs text-slate-600 mt-2">
            Sobre {resumen.totalVoluntarios} voluntarios registrados en padrón
          </p>
        </div>

        <div className="bg-white border border-slate-200 border-l-[5px] border-l-[#EE007C] rounded-xl p-6">
          <p className="text-xs font-semibold text-[#0C2340]/70">
            Acciones de la última semana
          </p>
          <p className="font-display font-black text-4xl tabular-nums text-[#0C2340] mt-2">
            {resumen.accionesSemana}
          </p>
          <p className="text-xs text-slate-600 mt-2">
            {acciones.length} actividades totales · {resumen.sinCobertura} circuitos urgentes
          </p>
        </div>
      </div>

      {/* Gráfico de barras + Lista de priorización */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Gráfico de barras: Acciones por tipo (últimos 30 días) */}
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
          <div className="mb-6 pb-4 border-b border-slate-100">
            <h2 className="font-display font-bold text-base text-[#0C2340]">
              Acciones por tipo en los últimos 30 días
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Distribución operativa de campo por categoría de actividad.
            </p>
          </div>

          <div className="space-y-5">
            {accionesPorTipo30Dias.map((row) => (
              <div key={row.tipo}>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-semibold text-[#0C2340]">{row.tipo}</span>
                  <span className="font-display font-bold tabular-nums text-sm text-[#0C2340]">
                    {row.cantidad}
                  </span>
                </div>
                <div className="w-full h-7 bg-slate-100 rounded-md overflow-hidden">
                  <div
                    className="h-full rounded-md transition-all duration-300"
                    style={{
                      backgroundColor: row.color,
                      width: `${Math.max(row.cantidad > 0 ? 6 : 0, row.porcentajeAncho)}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Lista de circuitos con menor cobertura */}
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-display font-bold text-base text-[#0C2340]">
                Circuitos con menor cobertura para priorizar recorridas
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Ordenados de menor a mayor presencia de referente, voluntarios y acciones recientes.
              </p>
            </div>
          </div>

          {circuitosPrioritarios.length === 0 ? (
            <div className="p-8 text-sm text-slate-500">
              No hay circuitos cargados todavía.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-white bg-[#0C2340]">
                    <th className="py-3 px-4">Circuito</th>
                    <th className="py-3 px-4">Localidad</th>
                    <th className="py-3 px-4 text-right">Voluntarios</th>
                    <th className="py-3 px-4">Estado</th>
                    <th className="py-3 px-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {circuitosPrioritarios.map((m) => (
                    <tr
                      key={m.circuito.id}
                      className="hover:bg-[#00AEEF]/5 transition-colors"
                    >
                      <td className="py-3 px-4 font-semibold text-[#0C2340]">
                        {m.circuito.nombre}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {m.circuito.localidad}
                      </td>
                      <td className="py-3 px-4 text-right font-display font-bold tabular-nums text-[#0C2340]">
                        {m.voluntariosActivos}
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold">
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className={`w-2.5 h-2.5 rounded-full inline-block ${
                              m.nivelCobertura === 'sin_cobertura'
                                ? 'bg-[#EE007C]'
                                : m.nivelCobertura === 'media'
                                ? 'bg-[#F8C300]'
                                : 'bg-[#00AEEF]'
                            }`}
                          />
                          <span
                            className={
                              m.nivelCobertura === 'sin_cobertura'
                                ? 'text-[#EE007C]'
                                : m.nivelCobertura === 'media'
                                ? 'text-[#0C2340]'
                                : 'text-[#00AEEF]'
                            }
                          >
                            {m.nivelCobertura === 'sin_cobertura'
                              ? 'Urgente / Sin cobertura'
                              : m.nivelCobertura === 'media'
                              ? 'Cobertura media'
                              : 'Cobertura alta'}
                          </span>
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onVerCircuitoEnMapa(m.circuito.id)}
                            className="inline-flex items-center gap-1 h-8 px-2.5 text-xs font-semibold text-[#0C2340] bg-white border-2 border-[#00AEEF] rounded-lg hover:bg-[#00AEEF]/10 whitespace-nowrap cursor-pointer"
                          >
                            <MapPin className="w-3.5 h-3.5" />
                            Ver mapa
                          </button>
                          {canCreateAction && (
                            <button
                              type="button"
                              onClick={() => onRegistrarAccion(m.circuito.id)}
                              className="inline-flex items-center gap-1 h-8 px-3 text-xs font-display font-bold text-white bg-[#EE007C] hover:bg-[#d1006d] rounded-lg whitespace-nowrap cursor-pointer"
                            >
                              Planificar
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
