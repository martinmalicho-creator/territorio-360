import type { Timestamp } from 'firebase/firestore';

export type DepartamentoJujuy =
  | 'Dr. Manuel Belgrano'
  | 'Palpalá'
  | 'El Carmen'
  | 'San Antonio'
  | 'San Pedro'
  | 'Santa Bárbara'
  | 'Ledesma'
  | 'Valle Grande'
  | 'Tumbaya'
  | 'Tilcara'
  | 'Humahuaca'
  | 'Cochinoca'
  | 'Yavi'
  | 'Rinconada'
  | 'Santa Catalina'
  | 'Susques';

export type LocalidadJujuy = string;

export type RolUsuario =
  | 'super_admin'
  | 'admin_general'
  | 'coord_departamento'
  | 'referente'
  | 'coordinador';

export type EstadoAcceso = 'aprobado' | 'pendiente' | 'revocado';

export type AdminNivel = 'super_admin' | 'admin_general';

export type RolReferente = 'Referente de circuito' | 'Coordinador de sección';

export type TipoAccion =
  | 'Recorrida'
  | 'Reunión'
  | 'Acto'
  | 'Reparto de material';

export type NivelCobertura = 'alta' | 'media' | 'sin_cobertura';

export type EstadoFiscales = 'Cubierta' | 'Parcial' | 'Sin fiscales';

export interface GeoPunto {
  lat: number;
  lng: number;
}

export interface CircuitoGeoJson {
  type: 'Polygon';
  puntos: GeoPunto[];
}

export interface AdminUser {
  uid: string;
  email: string;
  nombre: string;
  nivel: AdminNivel;
  activo: boolean;
  asignadoPorUid: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface UsuarioPerfil {
  uid: string;
  nombre: string;
  email: string;
  rol: RolUsuario;
  estadoAcceso: EstadoAcceso;
  departamento: DepartamentoJujuy | null;
  seccional: string | null;
  circuitoId: string | null;
  invitacionId?: string | null;
  aprobadoPorUid?: string | null;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface InvitacionAcceso {
  id: string;
  codigo: string;
  email: string;
  rol: 'coord_departamento' | 'referente';
  departamento: DepartamentoJujuy;
  seccional: string | null;
  circuitoId: string | null;
  nota: string | null;
  estado: 'pendiente' | 'usada' | 'revocada';
  creadoPorUid: string;
  usadoPorUid?: string | null;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  actorRol: string;
  accion: string;
  entidad: string;
  entidadId: string;
  detalle: string;
  departamento?: DepartamentoJujuy | null;
  createdAt?: Timestamp;
}

export interface Circuito {
  id: string;
  numero: number;
  nombre: string;
  departamento?: DepartamentoJujuy;
  localidad: LocalidadJujuy;
  seccion: string;
  electoresEstimados?: number;
  mesasEstimadas?: number;
  geojson: CircuitoGeoJson;
  referenteId: string | null;
  referenteUid: string | null;
  coberturaObjetivo: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface EscuelaVotacion {
  id: string;
  nombre: string;
  direccion: string;
  departamento: DepartamentoJujuy;
  seccional: string;
  circuitoId: string;
  mesasDesde: number;
  mesasHasta: number;
  cantidadMesas: number;
  electores: number;
  lat: number;
  lng: number;
  estadoFiscales: EstadoFiscales;
  fiscalesAsignados: number;
  responsableNombre: string | null;
  creadoPorUid: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Referente {
  id: string;
  nombre: string;
  telefono: string;
  email: string | null;
  departamento?: DepartamentoJujuy;
  circuitoId: string;
  rol: RolReferente;
  usuarioUid: string | null;
  creadoPorUid: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Voluntario {
  id: string;
  nombre: string;
  telefono: string;
  departamento?: DepartamentoJujuy;
  circuitoId: string;
  tarea: string;
  activo: boolean;
  referenteUid: string | null;
  creadoPorUid: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AccionTerritorial {
  id: string;
  departamento?: DepartamentoJujuy;
  circuitoId: string;
  tipo: TipoAccion;
  fecha: string; // YYYY-MM-DD
  descripcion: string;
  referenteId: string;
  referenteUid: string | null;
  creadoPorUid: string;
  createdAt?: Timestamp;
}

export interface CircuitoMetricas {
  circuito: Circuito;
  referente: Referente | null;
  voluntariosTotal: number;
  voluntariosActivos: number;
  accionesTotal: number;
  accionesUltimos30Dias: number;
  ultimaAccion: AccionTerritorial | null;
  nivelCobertura: NivelCobertura;
  porcentajeCobertura: number;
  escuelasCount: number;
  mesasCount: number;
}

export type VistaActiva =
  | 'mapa'
  | 'seccionales'
  | 'escuelas'
  | 'dashboard'
  | 'referentes'
  | 'voluntarios'
  | 'acciones'
  | 'accesos';
