import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { GraduationCap, RefreshCw, Search } from 'lucide-react';
import { DEPARTAMENTOS_JUJUY } from '../data/jujuyCircuitsSeed';
import type {
  CircuitoMetricas,
  DepartamentoJujuy,
  EscuelaVotacion,
  NivelCobertura,
} from '../types';

interface JujuyMapProps {
  metricas: CircuitoMetricas[];
  escuelas: EscuelaVotacion[];
  selectedCircuitoId: string | null;
  onSelectCircuito: (id: string) => void;
  focusedEscuelaId?: string | null;
  onClearFocusedEscuela?: () => void;
  departamentoFiltro: 'Todos' | DepartamentoJujuy;
  onChangeDepartamento: (dept: 'Todos' | DepartamentoJujuy) => void;
  showEscuelas: boolean;
  onToggleEscuelas: () => void;
  loadingData: boolean;
  seeding: boolean;
  dataError?: string | null;
  isCoordinador: boolean;
  lockedDepartamento?: DepartamentoJujuy | null;
  onTriggerSeed: () => Promise<void>;
}

const ETIQUETA_COBERTURA: Record<NivelCobertura, string> = {
  alta: 'Cobertura alta',
  media: 'Cobertura media',
  sin_cobertura: 'Sin cobertura',
};

const COLOR_ESCUELA: Record<
  EscuelaVotacion['estadoFiscales'],
  { pinBg: string; iconColor: string; dot: string; label: string }
> = {
  Cubierta: {
    pinBg: '#00AEEF',
    iconColor: '#FFFFFF',
    dot: '#FFFFFF',
    label: 'Cubierta',
  },
  Parcial: {
    pinBg: '#F8C300',
    iconColor: '#0C2340',
    dot: '#0C2340',
    label: 'Parcial',
  },
  'Sin fiscales': {
    pinBg: '#EE007C',
    iconColor: '#FFFFFF',
    dot: '#FFFFFF',
    label: 'Urgente / Sin cobertura',
  },
};

export function JujuyMap({
  metricas,
  escuelas,
  selectedCircuitoId,
  onSelectCircuito,
  focusedEscuelaId = null,
  onClearFocusedEscuela,
  departamentoFiltro,
  onChangeDepartamento,
  showEscuelas,
  onToggleEscuelas,
  loadingData,
  seeding,
  dataError,
  isCoordinador,
  lockedDepartamento = null,
  onTriggerSeed,
}: JujuyMapProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const geoLayerRef = useRef<L.LayerGroup | null>(null);
  const labelsLayerRef = useRef<L.LayerGroup | null>(null);
  const escuelasLayerRef = useRef<L.LayerGroup | null>(null);
  const schoolMarkersRef = useRef<Map<string, L.Marker>>(new Map());

  const [coberturaFiltro, setCoberturaFiltro] = useState<'todas' | NivelCobertura>('todas');
  const [busqueda, setBusqueda] = useState('');
  const [tilesFallback, setTilesFallback] = useState(false);

  const circuitosById = useMemo(() => {
    const map = new Map<string, CircuitoMetricas['circuito']>();
    for (const m of metricas) {
      map.set(m.circuito.id, m.circuito);
    }
    return map;
  }, [metricas]);

  const metricasFiltradas = useMemo(() => {
    const term = busqueda.trim().toLowerCase();
    return metricas.filter((m) => {
      if (
        departamentoFiltro !== 'Todos' &&
        (m.circuito.departamento ?? 'Dr. Manuel Belgrano') !== departamentoFiltro
      ) {
        return false;
      }
      if (
        coberturaFiltro !== 'todas' &&
        m.nivelCobertura !== coberturaFiltro
      ) {
        return false;
      }
      if (term) {
        const hayNombre = m.circuito.nombre.toLowerCase().includes(term);
        const haySeccion = m.circuito.seccion.toLowerCase().includes(term);
        const hayLocalidad = m.circuito.localidad.toLowerCase().includes(term);
        const hayRef = m.referente?.nombre.toLowerCase().includes(term) ?? false;
        return hayNombre || haySeccion || hayLocalidad || hayRef;
      }
      return true;
    });
  }, [metricas, departamentoFiltro, coberturaFiltro, busqueda]);

  const escuelasEnDepartamento = useMemo(() => {
    const term = busqueda.trim().toLowerCase();
    return escuelas.filter((e) => {
      const circ = circuitosById.get(e.circuitoId);
      const deptEfectivo = circ?.departamento ?? e.departamento;
      if (
        departamentoFiltro !== 'Todos' &&
        deptEfectivo !== departamentoFiltro
      ) {
        return false;
      }
      if (term) {
        const circNombre = circ?.nombre.toLowerCase() ?? '';
        const circLoc = circ?.localidad.toLowerCase() ?? '';
        return (
          e.nombre.toLowerCase().includes(term) ||
          e.direccion.toLowerCase().includes(term) ||
          e.seccional.toLowerCase().includes(term) ||
          deptEfectivo.toLowerCase().includes(term) ||
          circNombre.includes(term) ||
          circLoc.includes(term)
        );
      }
      return true;
    });
  }, [escuelas, departamentoFiltro, busqueda, circuitosById]);

  const escuelasFiltradas = useMemo(() => {
    if (!showEscuelas) return [];
    return escuelasEnDepartamento;
  }, [escuelasEnDepartamento, showEscuelas]);

  // Cajas de Cifras dinámicas sobre la vista territorial actual
  const resumenCajas = useMemo(() => {
    let alta = 0;
    let media = 0;
    let sin = 0;
    let voluntariosTotal = 0;
    for (const m of metricasFiltradas) {
      voluntariosTotal += m.voluntariosActivos;
      if (m.nivelCobertura === 'alta') alta += 1;
      else if (m.nivelCobertura === 'media') media += 1;
      else sin += 1;
    }
    const escuelasUrgentes = escuelasEnDepartamento.filter(
      (e) => e.estadoFiscales === 'Sin fiscales'
    ).length;
    const mesasTotales = escuelasEnDepartamento.reduce(
      (sum, e) => sum + e.cantidadMesas,
      0
    );

    return {
      totalCircuitos: metricasFiltradas.length,
      cubiertos: alta + media,
      alta,
      media,
      sin,
      voluntariosTotal,
      totalEscuelas: escuelasEnDepartamento.length,
      mesasTotales,
      urgentesTotal: sin + escuelasUrgentes,
      escuelasUrgentes,
    };
  }, [metricasFiltradas, escuelasEnDepartamento]);

  // Inicializar instancia de Leaflet
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapInstanceRef.current) return;

    const map = L.map(container, {
      center: [-24.198, -65.302],
      zoom: 12,
      zoomControl: true,
    });

    let tileErrorCount = 0;
    const osmLayer = L.tileLayer(
      'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }
    );

    const cartoFallback = L.tileLayer(
      'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
      {
        attribution: '&copy; OpenStreetMap &copy; CARTO',
        maxZoom: 19,
      }
    );

    osmLayer.on('tileerror', () => {
      tileErrorCount += 1;
      if (tileErrorCount === 3 && !map.hasLayer(cartoFallback)) {
        map.removeLayer(osmLayer);
        cartoFallback.addTo(map);
        setTilesFallback(true);
      }
    });

    osmLayer.addTo(map);

    const geoGroup = L.layerGroup().addTo(map);
    const labelGroup = L.layerGroup().addTo(map);
    const escuelasGroup = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;
    geoLayerRef.current = geoGroup;
    labelsLayerRef.current = labelGroup;
    escuelasLayerRef.current = escuelasGroup;

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
    });
    resizeObserver.observe(container);

    const invalidateTimer = window.setTimeout(() => {
      map.invalidateSize({ animate: false });
    }, 180);

    return () => {
      window.clearTimeout(invalidateTimer);
      resizeObserver.disconnect();
      map.remove();
      mapInstanceRef.current = null;
      geoLayerRef.current = null;
      labelsLayerRef.current = null;
      escuelasLayerRef.current = null;
    };
  }, []);

  // Centrar mapa en escuela enfocada o departamento seleccionado
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    if (focusedEscuelaId) {
      const esc = escuelas.find((e) => e.id === focusedEscuelaId);
      if (esc) {
        map.flyTo([esc.lat, esc.lng], 14, { duration: 0.45 });
        return;
      }
    }
    if (departamentoFiltro === 'Todos') {
      map.flyTo([-23.35, -65.35], 8, { duration: 0.45 });
      return;
    }
    const meta = DEPARTAMENTOS_JUJUY.find(
      (d) => d.departamento === departamentoFiltro
    );
    if (meta) {
      map.flyTo(meta.center, meta.zoom, { duration: 0.45 });
    }
  }, [departamentoFiltro, focusedEscuelaId, escuelas]);

  // Renderizar polígonos Celeste #00AEEF (25% opacidad) con borde 2px Azul Profundo #0C2340
  useEffect(() => {
    const group = geoLayerRef.current;
    const labels = labelsLayerRef.current;
    if (!group || !labels) return;
    group.clearLayers();
    labels.clearLayers();

    const metaMap = new Map<
      string,
      { isSelected: boolean; item: CircuitoMetricas }
    >();

    const features: GeoJSON.Feature<
      GeoJSON.Polygon,
      { id: string; nombre: string }
    >[] = [];

    for (const item of metricasFiltradas) {
      const { circuito } = item;
      const puntos = circuito.geojson?.puntos ?? [];
      if (puntos.length < 3) continue;

      const ring = puntos.map((p) => [p.lng, p.lat] as [number, number]);
      const first = ring[0];
      const last = ring[ring.length - 1];
      if (first[0] !== last[0] || first[1] !== last[1]) {
        ring.push([first[0], first[1]]);
      }

      metaMap.set(circuito.id, {
        isSelected: circuito.id === selectedCircuitoId,
        item,
      });

      features.push({
        type: 'Feature',
        properties: {
          id: circuito.id,
          nombre: circuito.nombre,
        },
        geometry: {
          type: 'Polygon',
          coordinates: [ring],
        },
      });
    }

    if (features.length === 0) return;

    const featureCollection: GeoJSON.FeatureCollection<
      GeoJSON.Polygon,
      { id: string; nombre: string }
    > = {
      type: 'FeatureCollection',
      features,
    };

    let selectedLayer: L.Path | null = null;

    const geoJsonLayer = L.geoJSON(featureCollection, {
      style: (feature) => {
        const id = feature?.properties?.id as string | undefined;
        const meta = id ? metaMap.get(id) : undefined;
        const isSelected = meta?.isSelected ?? false;
        return {
          color: isSelected ? '#EE007C' : '#0C2340',
          weight: isSelected ? 3 : 2,
          opacity: 1,
          fillColor: '#00AEEF',
          fillOpacity: showEscuelas ? (isSelected ? 0.22 : 0.14) : isSelected ? 0.38 : 0.25,
          smoothFactor: 0,
        };
      },
      onEachFeature: (feature, layer) => {
        const id = feature.properties.id;
        const meta = metaMap.get(id);
        if (!meta) return;

        const { isSelected, item } = meta;
        const { circuito, nivelCobertura, referente, voluntariosActivos, escuelasCount } =
          item;

        if (isSelected && layer instanceof L.Path) {
          selectedLayer = layer;
        }

        const refText = referente ? referente.nombre : 'Sin referente';
        layer.bindTooltip(
          `<div style="font-weight:600;">${circuito.nombre}</div><div style="opacity:.9;margin-top:2px;">${circuito.seccion} · ${ETIQUETA_COBERTURA[nivelCobertura]} · ${voluntariosActivos} vol. · ${escuelasCount} esc. · ${refText}</div>`,
          { sticky: true, className: 'civix-map-tooltip' }
        );

        layer.on('click', () => {
          onSelectCircuito(circuito.id);
        });

        layer.on('mouseover', () => {
          if (layer instanceof L.Path) {
            layer.setStyle({
              color: isSelected ? '#EE007C' : '#0C2340',
              weight: 3,
              fillOpacity: showEscuelas ? 0.26 : 0.38,
            });
            layer.bringToFront();
          }
        });

        layer.on('mouseout', () => {
          geoJsonLayer.resetStyle(layer);
          if (selectedLayer && selectedLayer !== layer) {
            selectedLayer.bringToFront();
          }
        });

        if (layer instanceof L.Polygon) {
          const bounds = layer.getBounds();
          if (bounds.isValid()) {
            const center = bounds.getCenter();
            const labelClass = showEscuelas
              ? 'civix-circuit-label civix-circuit-label--muted'
              : 'civix-circuit-label';
            const labelIcon = L.divIcon({
              className: '',
              html: `<div class="${labelClass}">C${circuito.numero}</div>`,
              iconSize: [38, 22],
              iconAnchor: [19, 11],
            });
            L.marker(center, { icon: labelIcon, interactive: false }).addTo(labels);
          }
        }
      },
    });

    geoJsonLayer.addTo(group);
    if (selectedLayer) {
      (selectedLayer as L.Path).bringToFront();
    }
  }, [metricasFiltradas, selectedCircuitoId, showEscuelas, onSelectCircuito]);

  // Marcadores de escuelas usando exclusivamente #00AEEF (cubierta), #F8C300 (parcial) y #EE007C (urgente/sin cobertura)
  useEffect(() => {
    const escuelasGroup = escuelasLayerRef.current;
    if (!escuelasGroup) return;
    escuelasGroup.clearLayers();
    schoolMarkersRef.current.clear();

    if (!showEscuelas) return;

    for (const esc of escuelasFiltradas) {
      const style = COLOR_ESCUELA[esc.estadoFiscales];
      const circ = circuitosById.get(esc.circuitoId);
      const deptEfectivo = circ?.departamento ?? esc.departamento;
      const circNombre = circ?.nombre ?? esc.circuitoId;
      const isFocused = focusedEscuelaId === esc.id;

      const schoolSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="${style.iconColor}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>`;

      const icon = L.divIcon({
        className: '',
        html: `<div class="civix-school-pin" style="background-color:${style.pinBg};${isFocused ? 'transform:scale(1.22);outline:3px solid #0C2340;' : ''}">${schoolSvg}</div>`,
        iconSize: [30, 30],
        iconAnchor: [15, 15],
      });

      const marker = L.marker([esc.lat, esc.lng], {
        icon,
        zIndexOffset: isFocused ? 900 : 500,
      });

      marker.bindTooltip(
        `<div style="font-weight:600;">${esc.nombre}</div><div style="opacity:.9;margin-top:2px;">${esc.direccion}</div><div style="opacity:.85;margin-top:2px;">Dpto. ${deptEfectivo} · ${circNombre}</div><div style="opacity:.9;margin-top:2px;">Mesas ${esc.mesasDesde}–${esc.mesasHasta} (${esc.cantidadMesas}) · ${esc.electores.toLocaleString('es-AR')} electores · ${style.label}</div>`,
        { direction: 'top', offset: [0, -12], className: 'civix-map-tooltip' }
      );

      marker.on('click', () => {
        onSelectCircuito(esc.circuitoId);
      });

      marker.addTo(escuelasGroup);
      schoolMarkersRef.current.set(esc.id, marker);

      if (isFocused) {
        marker.openTooltip();
      }
    }
  }, [
    escuelasFiltradas,
    showEscuelas,
    focusedEscuelaId,
    circuitosById,
    onSelectCircuito,
  ]);

  return (
    <div className="flex flex-col gap-4">
      {/* Fila superior de 3 tarjetas métricas ('Cajas de Cifras') con borde izquierdo de 5px */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 border-l-[5px] border-l-[#00AEEF] rounded-xl p-5">
          <p className="text-xs font-semibold text-[#0C2340]/70">
            Circuitos en vista territorial
          </p>
          <p className="font-display font-black text-3xl text-[#0C2340] tabular-nums mt-1.5">
            {resumenCajas.totalCircuitos}
          </p>
          <p className="text-xs text-slate-600 mt-1.5">
            {resumenCajas.cubiertos} activos · {resumenCajas.voluntariosTotal} voluntarios en campo
          </p>
        </div>

        <div className="bg-white border border-slate-200 border-l-[5px] border-l-[#F8C300] rounded-xl p-5">
          <p className="text-xs font-semibold text-[#0C2340]/70">
            Escuelas de votación en zona
          </p>
          <p className="font-display font-black text-3xl text-[#0C2340] tabular-nums mt-1.5">
            {resumenCajas.totalEscuelas}
          </p>
          <p className="text-xs text-slate-600 mt-1.5">
            {resumenCajas.mesasTotales.toLocaleString('es-AR')} mesas habilitadas en padrón
          </p>
        </div>

        <div className="bg-white border border-slate-200 border-l-[5px] border-l-[#EE007C] rounded-xl p-5">
          <p className="text-xs font-semibold text-[#0C2340]/70">
            Urgente / Sin cobertura
          </p>
          <p className="font-display font-black text-3xl text-[#0C2340] tabular-nums mt-1.5">
            {resumenCajas.urgentesTotal}
          </p>
          <p className="text-xs text-slate-600 mt-1.5">
            {resumenCajas.sin} circuitos sin equipo · {resumenCajas.escuelasUrgentes} escuelas sin fiscales
          </p>
        </div>
      </div>

      {/* Barra de controles territoriales: fondo blanco, borde sólido 2px en Celeste #00AEEF, sin sombras difusas */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {lockedDepartamento ? (
            <div className="h-10 px-3 inline-flex items-center text-xs font-semibold bg-[#00AEEF]/10 border-2 border-[#00AEEF] rounded-lg text-[#0C2340]">
              Jurisdicción habilitada: Dpto. {lockedDepartamento}
            </div>
          ) : (
            <select
              aria-label="Seleccionar departamento de Jujuy"
              value={departamentoFiltro}
              onChange={(e) => {
                onClearFocusedEscuela?.();
                onChangeDepartamento(
                  e.target.value as 'Todos' | DepartamentoJujuy
                );
              }}
              className="h-10 px-3 text-xs font-semibold bg-white border-2 border-[#00AEEF] rounded-lg text-[#0C2340] focus:outline-none focus:ring-2 focus:ring-[#0C2340]"
            >
              <option value="Todos">Toda la provincia de Jujuy (16 Dptos.)</option>
              {DEPARTAMENTOS_JUJUY.map((d) => (
                <option key={d.departamento} value={d.departamento}>
                  Dpto. {d.departamento} ({d.region})
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={onToggleEscuelas}
            aria-pressed={showEscuelas}
            className={`inline-flex items-center gap-2 h-10 px-4 text-xs font-semibold rounded-lg border-2 border-[#00AEEF] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showEscuelas
                ? 'bg-[#00AEEF]/12 text-[#0C2340]'
                : 'bg-white text-[#0C2340] hover:bg-[#00AEEF]/10'
            }`}
          >
            <GraduationCap className="w-4 h-4 text-[#0C2340]" />
            {showEscuelas
              ? `Escuelas activas (${escuelasFiltradas.length})`
              : `Activar escuelas (${escuelas.length})`}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#0C2340]/60 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar circuito, seccional o escuela..."
              className="h-10 pl-9 pr-3 w-64 text-xs font-medium bg-white border-2 border-[#00AEEF] rounded-lg text-[#0C2340] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0C2340]"
            />
          </div>

          <select
            aria-label="Filtrar por nivel de cobertura"
            value={coberturaFiltro}
            onChange={(e) =>
              setCoberturaFiltro(e.target.value as 'todas' | NivelCobertura)
            }
            className="h-10 px-3 text-xs font-semibold bg-white border-2 border-[#00AEEF] rounded-lg text-[#0C2340] focus:outline-none focus:ring-2 focus:ring-[#0C2340]"
          >
            <option value="todas">
              Todas las coberturas ({metricasFiltradas.length})
            </option>
            <option value="alta">Cobertura alta ({resumenCajas.alta})</option>
            <option value="media">Cobertura media ({resumenCajas.media})</option>
            <option value="sin_cobertura">Sin cobertura ({resumenCajas.sin})</option>
          </select>

          {isCoordinador && metricas.length === 0 && !loadingData && (
            <button
              type="button"
              onClick={onTriggerSeed}
              disabled={seeding}
              className="inline-flex items-center gap-1.5 h-10 px-4 bg-[#EE007C] hover:bg-[#d1006d] text-white font-display font-bold text-xs rounded-lg disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${seeding ? 'animate-spin' : ''}`}
              />
              {seeding ? 'Cargando Jujuy...' : 'Cargar padrón Jujuy'}
            </button>
          )}
        </div>
      </div>

      {dataError && (
        <div className="p-3 bg-white border-2 border-[#EE007C] rounded-lg text-xs font-medium text-[#0C2340]">
          Error al cargar datos territoriales: {dataError}
        </div>
      )}

      {/* Contenedor del Mapa Leaflet */}
      <div className="relative w-full h-[540px] lg:h-[calc(100vh-20rem)] min-h-[480px] bg-slate-200 border-2 border-[#0C2340]/20 rounded-xl overflow-hidden">
        <div
          ref={mapContainerRef}
          className="absolute inset-0 w-full h-full"
        />

        {/* Leyenda de polígonos y escuelas */}
        <div className="absolute bottom-4 left-4 z-[400] bg-white border-2 border-[#00AEEF] rounded-lg px-3.5 py-2.5">
          <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-[#0C2340]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded-sm inline-block bg-[#00AEEF]/25 border-2 border-[#0C2340]" />
              Circuitos ({metricasFiltradas.length})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded-sm inline-block bg-[#00AEEF]/35 border-2 border-[#EE007C]" />
              Circuito seleccionado
            </span>
            {showEscuelas && (
              <span className="inline-flex flex-wrap items-center gap-3 border-l border-slate-300 pl-3">
                <span className="font-semibold text-[#0C2340]">
                  Escuelas ({escuelasFiltradas.length}):
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#00AEEF] inline-block" />
                  Cubierta
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#F8C300] inline-block" />
                  Parcial
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#EE007C] inline-block" />
                  Urgente / Sin cobertura
                </span>
              </span>
            )}
            {tilesFallback && (
              <span className="text-slate-500">· Mapa base alternativo</span>
            )}
          </div>
        </div>

        {(loadingData || seeding) && (
          <div className="absolute top-4 right-4 z-[400] bg-white border-2 border-[#00AEEF] rounded-lg px-3.5 py-2 text-xs font-semibold text-[#0C2340]">
            {seeding
              ? 'Sincronizando departamentos, seccionales y escuelas de Jujuy...'
              : 'Sincronizando mapa...'}
          </div>
        )}
      </div>
    </div>
  );
}
