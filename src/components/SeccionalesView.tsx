import { useMemo, useState } from 'react';
import { MapPin, Search } from 'lucide-react';
import { DEPARTAMENTOS_JUJUY } from '../data/jujuyCircuitsSeed';
import type { CircuitoMetricas, DepartamentoJujuy, EscuelaVotacion } from '../types';

interface SeccionalesViewProps {
  metricas: CircuitoMetricas[];
  escuelas: EscuelaVotacion[];
  onVerCircuitoEnMapa: (circuitoId: string) => void;
  onVerDepartamentoEnMapa: (departamento: DepartamentoJujuy) => void;
}

type RegionFiltro = 'Todas' | 'Valles' | 'Ramal' | 'Quebrada' | 'Puna';

export function SeccionalesView({
  metricas,
  escuelas,
  onVerCircuitoEnMapa,
  onVerDepartamentoEnMapa,
}: SeccionalesViewProps) {
  const [regionFiltro, setRegionFiltro] = useState<RegionFiltro>('Todas');
  const [busqueda, setBusqueda] = useState('');

  const departamentosConDatos = useMemo(() => {
    const term = busqueda.trim().toLowerCase();

    return DEPARTAMENTOS_JUJUY.filter((d) => {
      if (regionFiltro !== 'Todas' && d.region !== regionFiltro) return false;
      if (!term) return true;
      const matchDept =
        d.departamento.toLowerCase().includes(term) ||
        d.cabecera.toLowerCase().includes(term) ||
        d.seccionalesDescripcion.toLowerCase().includes(term);
      const matchCirc = metricas.some(
        (m) =>
          (m.circuito.departamento ?? '') === d.departamento &&
          (m.circuito.nombre.toLowerCase().includes(term) ||
            m.circuito.seccion.toLowerCase().includes(term))
      );
      return matchDept || matchCirc;
    }).map((dept) => {
      const circuitosDept = metricas
        .filter((m) => m.circuito.departamento === dept.departamento)
        .sort((a, b) => a.circuito.numero - b.circuito.numero);

      const escuelasDept = escuelas.filter(
        (e) => e.departamento === dept.departamento
      );

      const totalElectores = circuitosDept.reduce(
        (sum, m) => sum + (m.circuito.electoresEstimados ?? 0),
        0
      );
      const totalMesas = circuitosDept.reduce(
        (sum, m) => sum + (m.circuito.mesasEstimadas ?? 0),
        0
      );

      // Agrupar circuitos por seccional
      const seccionalesUnicas = Array.from(
        new Set(circuitosDept.map((m) => m.circuito.seccion))
      );

      return {
        meta: dept,
        circuitos: circuitosDept,
        escuelasCount: escuelasDept.length,
        totalElectores,
        totalMesas,
        seccionalesUnicas,
      };
    });
  }, [metricas, escuelas, regionFiltro, busqueda]);

  return (
    <div className="space-y-6">
      {/* Barra superior de regiones y búsqueda */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg">
          {(['Todas', 'Valles', 'Ramal', 'Quebrada', 'Puna'] as const).map(
            (reg) => (
              <button
                key={reg}
                type="button"
                onClick={() => setRegionFiltro(reg)}
                className={`px-3 h-8 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  regionFiltro === reg
                    ? 'bg-[#0C2340] text-white'
                    : 'text-[#0C2340]/75 hover:text-[#0C2340]'
                }`}
              >
                {reg === 'Todas' ? 'Los 16 Departamentos' : reg}
              </button>
            )
          )}
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-[#0C2340]/60 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar departamento, seccional o circuito..."
            className="h-10 pl-9 pr-3 w-full sm:w-80 text-xs font-medium bg-white border-2 border-[#00AEEF] rounded-lg text-[#0C2340] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0C2340]"
          />
        </div>
      </div>

      {/* Tarjetas por departamento con división de seccionales y circuitos */}
      <div className="grid grid-cols-1 gap-5">
        {departamentosConDatos.map(
          ({
            meta,
            circuitos,
            escuelasCount,
            totalElectores,
            totalMesas,
            seccionalesUnicas,
          }) => (
            <section
              key={meta.departamento}
              className="bg-white border border-slate-200 rounded-xl overflow-hidden"
            >
              <div className="p-6 border-b border-slate-200 flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                <div className="max-w-3xl">
                  <p className="text-xs font-medium text-[#00AEEF]">
                    Región {meta.region} · Cabecera: {meta.cabecera} ·{' '}
                    <span className="tabular-nums">{seccionalesUnicas.length}</span>{' '}
                    seccionales ·{' '}
                    <span className="tabular-nums">{circuitos.length}</span>{' '}
                    circuitos
                  </p>
                  <h2 className="font-display font-bold text-lg text-[#0C2340] mt-1">
                    Departamento {meta.departamento}
                  </h2>
                  <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                    {meta.seccionalesDescripcion}
                  </p>
                </div>

                <div className="flex flex-wrap lg:flex-col items-start lg:items-end gap-3 shrink-0">
                  <div className="flex items-center gap-6 text-right">
                    <div>
                      <p className="text-xs text-slate-500">Electores est.</p>
                      <p className="font-display font-black text-lg tabular-nums text-[#0C2340]">
                        {totalElectores.toLocaleString('es-AR')}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Mesas est.</p>
                      <p className="font-display font-black text-lg tabular-nums text-[#0C2340]">
                        {totalMesas}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Escuelas</p>
                      <p className="font-display font-black text-lg tabular-nums text-[#0C2340]">
                        {escuelasCount}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onVerDepartamentoEnMapa(meta.departamento)}
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold text-[#0C2340] bg-white border-2 border-[#00AEEF] hover:bg-[#00AEEF]/10 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    Enfocar en mapa
                  </button>
                </div>
              </div>

              {circuitos.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-[#0C2340] text-xs font-semibold text-white">
                        <th className="py-2.5 px-4">Circuito</th>
                        <th className="py-2.5 px-4">Seccional / Jurisdicción</th>
                        <th className="py-2.5 px-4 text-right">Electores</th>
                        <th className="py-2.5 px-4 text-right">Mesas</th>
                        <th className="py-2.5 px-4">Referente</th>
                        <th className="py-2.5 px-4">Cobertura</th>
                        <th className="py-2.5 px-4 text-right">Mapa</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-sm">
                      {circuitos.map((m) => (
                        <tr
                          key={m.circuito.id}
                          className="hover:bg-[#00AEEF]/5 transition-colors"
                        >
                          <td className="py-2.5 px-4 font-semibold text-[#0C2340]">
                            {m.circuito.nombre}
                          </td>
                          <td className="py-2.5 px-4 text-xs text-slate-600">
                            {m.circuito.seccion}
                          </td>
                          <td className="py-2.5 px-4 text-right tabular-nums text-xs font-medium text-slate-700">
                            {(m.circuito.electoresEstimados ?? 0).toLocaleString(
                              'es-AR'
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-right tabular-nums text-xs font-medium text-slate-700">
                            {m.circuito.mesasEstimadas ?? 0}
                          </td>
                          <td className="py-2.5 px-4 text-xs text-slate-700">
                            {m.referente ? m.referente.nombre : 'Sin asignar'}
                          </td>
                          <td className="py-2.5 px-4 text-xs font-semibold">
                            <span className="inline-flex items-center gap-1.5">
                              <span
                                className={`w-2 h-2 rounded-full inline-block ${
                                  m.nivelCobertura === 'alta'
                                    ? 'bg-[#00AEEF]'
                                    : m.nivelCobertura === 'media'
                                    ? 'bg-[#F8C300]'
                                    : 'bg-[#EE007C]'
                                }`}
                              />
                              <span
                                className={
                                  m.nivelCobertura === 'alta'
                                    ? 'text-[#00AEEF]'
                                    : m.nivelCobertura === 'media'
                                    ? 'text-[#0C2340]'
                                    : 'text-[#EE007C]'
                                }
                              >
                                {m.nivelCobertura === 'alta'
                                  ? 'Alta'
                                  : m.nivelCobertura === 'media'
                                  ? 'Media'
                                  : 'Urgente / Sin cobertura'}
                              </span>
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => onVerCircuitoEnMapa(m.circuito.id)}
                              className="text-xs font-semibold text-[#00AEEF] hover:text-[#0C2340] whitespace-nowrap cursor-pointer"
                            >
                              Ver circuito
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )
        )}
      </div>
    </div>
  );
}
