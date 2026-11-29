import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  SEED_ACCIONES,
  SEED_CIRCUITOS,
  SEED_ESCUELAS,
  SEED_REFERENTES,
  SEED_VOLUNTARIOS,
} from '../data/jujuyCircuitsSeed';
import type {
  AccionTerritorial,
  AdminUser,
  AuditLog,
  Circuito,
  DepartamentoJujuy,
  EscuelaVotacion,
  EstadoAcceso,
  EstadoFiscales,
  InvitacionAcceso,
  Referente,
  RolReferente,
  RolUsuario,
  TipoAccion,
  UsuarioPerfil,
  Voluntario,
} from '../types';

const ID_REGEX = /^[a-zA-Z0-9_-]+$/;
const SEED_BATCH_CHUNK_SIZE = 5;
export const MAX_ADMIN_GENERALES = 10;

const SEED_CIRCUITO_DEPTO_MAP = new Map<string, DepartamentoJujuy>(
  SEED_CIRCUITOS.map((c) => [c.id, c.departamento])
);

function sanitizeId(raw: string, fallbackPrefix: string): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  if (!cleaned || !ID_REGEX.test(cleaned)) {
    return `${fallbackPrefix}-${Date.now()}`;
  }
  return cleaned;
}

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`;
}

function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let part1 = '';
  let part2 = '';
  for (let i = 0; i < 4; i++) {
    part1 += chars[Math.floor(Math.random() * chars.length)];
    part2 += chars[Math.floor(Math.random() * chars.length)];
  }
  return `JUX-${part1}-${part2}`;
}

function formatDateDaysAgo(daysAgo: number): string {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  return date.toISOString().slice(0, 10);
}

export function clampStr(val: string, min: number, max: number, label: string): string {
  const trimmed = val.trim();
  if (trimmed.length < min) {
    throw new Error(`${label} debe tener al menos ${min} caracteres.`);
  }
  return trimmed.slice(0, max);
}

export function isProvincialAdminRole(rol?: RolUsuario | null): boolean {
  return rol === 'super_admin' || rol === 'admin_general' || rol === 'coordinador';
}

async function registrarAuditLog(input: {
  actorUid: string;
  actorEmail: string;
  actorRol: string;
  accion: string;
  entidad: string;
  entidadId: string;
  detalle: string;
  departamento?: DepartamentoJujuy | null;
}): Promise<void> {
  const id = generateId('log');
  try {
    await setDoc(doc(db, 'audit_logs', id), {
      id,
      actorUid: input.actorUid,
      actorEmail: input.actorEmail.slice(0, 200),
      actorRol: input.actorRol.slice(0, 40),
      accion: input.accion.slice(0, 80),
      entidad: input.entidad.slice(0, 60),
      entidadId: input.entidadId.slice(0, 128),
      detalle: input.detalle.slice(0, 400),
      departamento: input.departamento ?? null,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('No se pudo registrar auditoría:', err);
  }
}

async function claimMatchingInvitationBatch(
  user: User,
  inv: InvitacionAcceso,
  userExists: boolean
): Promise<UsuarioPerfil> {
  const userRef = doc(db, 'users', user.uid);
  const invRef = doc(db, 'invitaciones', inv.id);
  const nombre = (user.displayName || user.email?.split('@')[0] || 'Usuario Territorio 360')
    .trim()
    .slice(0, 120);
  const email = (user.email || inv.email).toLowerCase().slice(0, 200);

  const batch = writeBatch(db);
  batch.update(invRef, {
    estado: 'usada',
    usadoPorUid: user.uid,
    updatedAt: serverTimestamp(),
  });

  if (userExists) {
    batch.update(userRef, {
      nombre: nombre.length >= 2 ? nombre : 'Usuario Territorio 360',
      rol: inv.rol,
      estadoAcceso: 'aprobado',
      departamento: inv.departamento,
      seccional: inv.seccional ?? null,
      circuitoId: inv.circuitoId ?? null,
      invitacionId: inv.id,
      aprobadoPorUid: inv.creadoPorUid,
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(userRef, {
      uid: user.uid,
      nombre: nombre.length >= 2 ? nombre : 'Usuario Territorio 360',
      email,
      rol: inv.rol,
      estadoAcceso: 'aprobado',
      departamento: inv.departamento,
      seccional: inv.seccional ?? null,
      circuitoId: inv.circuitoId ?? null,
      invitacionId: inv.id,
      aprobadoPorUid: inv.creadoPorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  await batch.commit();

  await registrarAuditLog({
    actorUid: user.uid,
    actorEmail: email,
    actorRol: inv.rol,
    accion: 'INVITACION_RECLAMADA',
    entidad: 'invitaciones',
    entidadId: inv.id,
    detalle: `Activación automática por invitación (${inv.codigo}) como ${inv.rol} en ${inv.departamento}.`,
    departamento: inv.departamento,
  });

  const updatedSnap = await getDoc(userRef);
  return updatedSnap.data() as UsuarioPerfil;
}

export async function ensureUserProfile(user: User): Promise<UsuarioPerfil> {
  const userRef = doc(db, 'users', user.uid);
  const emailLower = (user.email || '').trim().toLowerCase();
  const isBootstrappedAdmin =
    emailLower === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() && user.emailVerified;

  try {
    if (isBootstrappedAdmin) {
      const adminRef = doc(db, 'admins', user.uid);
      const adminSnap = await getDoc(adminRef);
      if (!adminSnap.exists()) {
        await setDoc(adminRef, {
          uid: user.uid,
          email: (user.email ?? BOOTSTRAPPED_ADMIN_EMAIL).toLowerCase().slice(0, 200),
          nombre: (user.displayName || 'Super Administrador').slice(0, 120),
          nivel: 'super_admin',
          activo: true,
          asignadoPorUid: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        const aData = adminSnap.data() as Partial<AdminUser>;
        if (!aData.nivel || aData.activo !== true) {
          await updateDoc(adminRef, {
            nombre: (user.displayName || aData.nombre || 'Super Administrador').slice(0, 120),
            nivel: 'super_admin',
            activo: true,
            asignadoPorUid: user.uid,
            updatedAt: serverTimestamp(),
          });
        }
      }

      const snap = await getDoc(userRef);
      if (snap.exists()) {
        const data = snap.data() as UsuarioPerfil;
        if (data.rol !== 'super_admin' || data.estadoAcceso !== 'aprobado') {
          await updateDoc(userRef, {
            rol: 'super_admin',
            estadoAcceso: 'aprobado',
            aprobadoPorUid: user.uid,
            updatedAt: serverTimestamp(),
          });
          const refreshed = await getDoc(userRef);
          return refreshed.data() as UsuarioPerfil;
        }
        return data;
      }

      const nombre = (user.displayName || 'Super Administrador').trim().slice(0, 120);
      await setDoc(userRef, {
        uid: user.uid,
        nombre: nombre.length >= 2 ? nombre : 'Super Administrador',
        email: emailLower.slice(0, 200),
        rol: 'super_admin',
        estadoAcceso: 'aprobado',
        departamento: null,
        seccional: null,
        circuitoId: null,
        invitacionId: null,
        aprobadoPorUid: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const createdSnap = await getDoc(userRef);
      return createdSnap.data() as UsuarioPerfil;
    }

    // Verificar si el usuario ya figura en /admins/{uid} como admin activo
    const adminRef = doc(db, 'admins', user.uid);
    const adminSnap = await getDoc(adminRef);
    const adminData = adminSnap.exists() ? (adminSnap.data() as AdminUser) : null;
    const activeAdminRole: RolUsuario | null =
      adminData && adminData.activo ? adminData.nivel : null;

    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data() as UsuarioPerfil;

      if (activeAdminRole && (data.rol !== activeAdminRole || data.estadoAcceso !== 'aprobado')) {
        await updateDoc(userRef, {
          rol: activeAdminRole,
          estadoAcceso: 'aprobado',
          updatedAt: serverTimestamp(),
        });
        const refreshed = await getDoc(userRef);
        return refreshed.data() as UsuarioPerfil;
      }

      // Migración limpia de perfiles heredados sin estadoAcceso
      if (!data.estadoAcceso) {
        await updateDoc(userRef, {
          rol: 'referente',
          estadoAcceso: 'pendiente',
          departamento: null,
          seccional: null,
          circuitoId: null,
          updatedAt: serverTimestamp(),
        });
        const migrated = await getDoc(userRef);
        return migrated.data() as UsuarioPerfil;
      }

      // Si está pendiente y tiene invitación pre-autorizada por email, activarla automáticamente
      if (data.estadoAcceso === 'pendiente' && emailLower) {
        const invSnap = await getDocs(
          query(
            collection(db, 'invitaciones'),
            where('email', '==', emailLower),
            where('estado', '==', 'pendiente')
          )
        );
        if (!invSnap.empty) {
          const inv = invSnap.docs[0].data() as InvitacionAcceso;
          return await claimMatchingInvitationBatch(user, inv, true);
        }
      }

      return data;
    }

    // Nuevo usuario: si existe invitación pendiente para su email verificado, activarla atómicamente
    if (emailLower) {
      const invSnap = await getDocs(
        query(
          collection(db, 'invitaciones'),
          where('email', '==', emailLower),
          where('estado', '==', 'pendiente')
        )
      );
      if (!invSnap.empty) {
        const inv = invSnap.docs[0].data() as InvitacionAcceso;
        return await claimMatchingInvitationBatch(user, inv, false);
      }
    }

    // Caso contrario: alta segura en sala de espera ('pendiente'), sin privilegios ni acceso
    const rol: RolUsuario = activeAdminRole ?? 'referente';
    const estadoAcceso: EstadoAcceso = activeAdminRole ? 'aprobado' : 'pendiente';
    const nombre = (user.displayName || emailLower.split('@')[0] || 'Usuario Territorio 360')
      .trim()
      .slice(0, 120);

    await setDoc(userRef, {
      uid: user.uid,
      nombre: nombre.length >= 2 ? nombre : 'Usuario Territorio 360',
      email: (emailLower || 'sin-email@territorio360.org').slice(0, 200),
      rol,
      estadoAcceso,
      departamento: null,
      seccional: null,
      circuitoId: null,
      invitacionId: null,
      aprobadoPorUid: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const createdSnap = await getDoc(userRef);
    return createdSnap.data() as UsuarioPerfil;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }
}

export async function claimInvitationByCode(
  user: User,
  codigoInput: string
): Promise<UsuarioPerfil> {
  const emailLower = (user.email || '').trim().toLowerCase();
  const codigo = codigoInput.trim().toUpperCase();
  if (!codigo || codigo.length < 6) {
    throw new Error('Ingresá un código de invitación válido (ej. JUX-ABCD-1234).');
  }
  if (!emailLower) {
    throw new Error('Tu cuenta no posee un correo verificado.');
  }

  try {
    const invSnap = await getDocs(
      query(
        collection(db, 'invitaciones'),
        where('email', '==', emailLower),
        where('estado', '==', 'pendiente')
      )
    );

    const matchingDoc = invSnap.docs.find(
      (d) => (d.data() as InvitacionAcceso).codigo.toUpperCase() === codigo
    );
    if (!matchingDoc) {
      throw new Error(
        `No encontramos una invitación activa con ese código para el correo ${emailLower}. Verificá el código o pedile a un Administrador General que apruebe tu usuario.`
      );
    }

    const inv = matchingDoc.data() as InvitacionAcceso;
    const userSnap = await getDoc(doc(db, 'users', user.uid));
    return await claimMatchingInvitationBatch(user, inv, userSnap.exists());
  } catch (error) {
    if (error instanceof Error && !error.message.includes('permission')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, 'invitaciones');
  }
}

function geoJsonEquals(
  a?: Circuito['geojson'] | null,
  b?: Circuito['geojson'] | null
): boolean {
  if (!a || !b || !Array.isArray(a.puntos) || !Array.isArray(b.puntos)) {
    return false;
  }
  if (a.puntos.length !== b.puntos.length) return false;
  return a.puntos.every(
    (p, idx) =>
      Math.abs(p.lat - b.puntos[idx].lat) < 1e-6 &&
      Math.abs(p.lng - b.puntos[idx].lng) < 1e-6
  );
}

type BatchOperation = (batch: ReturnType<typeof writeBatch>) => void;

async function commitBatchInChunks(
  operations: BatchOperation[],
  errorPath: string
): Promise<void> {
  for (let i = 0; i < operations.length; i += SEED_BATCH_CHUNK_SIZE) {
    const chunk = operations.slice(i, i + SEED_BATCH_CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const applyOp of chunk) {
      applyOp(batch);
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, errorPath);
    }
  }
}

export async function seedJujuyData(currentUid: string): Promise<void> {
  try {
    const existingCircuitosSnap = await getDocs(
      query(collection(db, 'circuitos'), where('numero', '>=', 1))
    );
    const existingCircMap = new Map<string, Circuito>();
    for (const d of existingCircuitosSnap.docs) {
      existingCircMap.set(d.id, d.data() as Circuito);
    }

    const circOps: BatchOperation[] = [];

    for (const c of SEED_CIRCUITOS) {
      const prev = existingCircMap.get(c.id);
      const ref = doc(db, 'circuitos', c.id);
      if (!prev) {
        circOps.push((batch) =>
          batch.set(ref, {
            id: c.id,
            numero: c.numero,
            nombre: c.nombre.slice(0, 120),
            departamento: c.departamento,
            localidad: c.localidad.slice(0, 100),
            seccion: c.seccion.slice(0, 120),
            electoresEstimados: c.electoresEstimados,
            mesasEstimadas: c.mesasEstimadas,
            geojson: c.geojson,
            referenteId: c.referenteId,
            referenteUid: null,
            coberturaObjetivo: c.coberturaObjetivo,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
      } else if (
        !prev.departamento ||
        !prev.electoresEstimados ||
        !geoJsonEquals(prev.geojson, c.geojson)
      ) {
        circOps.push((batch) =>
          batch.update(ref, {
            nombre: c.nombre.slice(0, 120),
            departamento: c.departamento,
            localidad: c.localidad.slice(0, 100),
            seccion: c.seccion.slice(0, 120),
            electoresEstimados: c.electoresEstimados,
            mesasEstimadas: c.mesasEstimadas,
            geojson: c.geojson,
            updatedAt: serverTimestamp(),
          })
        );
      }
    }

    await commitBatchInChunks(circOps, 'seed_jujuy/circuitos');

    const resolveDepto = (circuitoId: string): DepartamentoJujuy =>
      existingCircMap.get(circuitoId)?.departamento ??
      SEED_CIRCUITO_DEPTO_MAP.get(circuitoId) ??
      'Dr. Manuel Belgrano';

    const [existingEsc, existingRef, existingVol, existingAcc] = await Promise.all([
      getDocs(query(collection(db, 'escuelas'), where('cantidadMesas', '>=', 1))),
      getDocs(collection(db, 'referentes')),
      getDocs(collection(db, 'voluntarios')),
      getDocs(collection(db, 'acciones')),
    ]);

    const existingEscMap = new Map<string, EscuelaVotacion>();
    for (const d of existingEsc.docs) {
      existingEscMap.set(d.id, d.data() as EscuelaVotacion);
    }

    const escOps: BatchOperation[] = [];
    for (const e of SEED_ESCUELAS) {
      const prev = existingEscMap.get(e.id);
      const escRef = doc(db, 'escuelas', e.id);
      if (!prev) {
        escOps.push((batch) =>
          batch.set(escRef, {
            id: e.id,
            nombre: e.nombre.slice(0, 160),
            direccion: e.direccion.slice(0, 160),
            departamento: e.departamento,
            seccional: e.seccional.slice(0, 120),
            circuitoId: e.circuitoId,
            mesasDesde: e.mesasDesde,
            mesasHasta: e.mesasHasta,
            cantidadMesas: e.cantidadMesas,
            electores: e.electores,
            lat: e.lat,
            lng: e.lng,
            estadoFiscales: e.estadoFiscales,
            fiscalesAsignados: e.fiscalesAsignados,
            responsableNombre: e.responsableNombre,
            creadoPorUid: currentUid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
      } else if (
        prev.nombre !== e.nombre.slice(0, 160) ||
        prev.direccion !== e.direccion.slice(0, 160) ||
        prev.departamento !== e.departamento ||
        prev.seccional !== e.seccional.slice(0, 120) ||
        prev.circuitoId !== e.circuitoId ||
        Math.abs(prev.lat - e.lat) > 1e-6 ||
        Math.abs(prev.lng - e.lng) > 1e-6
      ) {
        escOps.push((batch) =>
          batch.update(escRef, {
            nombre: e.nombre.slice(0, 160),
            direccion: e.direccion.slice(0, 160),
            departamento: e.departamento,
            seccional: e.seccional.slice(0, 120),
            circuitoId: e.circuitoId,
            lat: e.lat,
            lng: e.lng,
            updatedAt: serverTimestamp(),
          })
        );
      }
    }
    await commitBatchInChunks(escOps, 'seed_jujuy/escuelas');

    // Backfill departamento en referentes, voluntarios y acciones existentes + crear faltantes
    const refMap = new Map<string, Referente>();
    for (const d of existingRef.docs) refMap.set(d.id, d.data() as Referente);

    const refOps: BatchOperation[] = [];
    for (const [id, r] of refMap.entries()) {
      if (!r.departamento) {
        refOps.push((batch) =>
          batch.update(doc(db, 'referentes', id), {
            departamento: resolveDepto(r.circuitoId),
            updatedAt: serverTimestamp(),
          })
        );
      }
    }
    for (const r of SEED_REFERENTES) {
      if (!refMap.has(r.id)) {
        refOps.push((batch) =>
          batch.set(doc(db, 'referentes', r.id), {
            id: r.id,
            nombre: r.nombre,
            telefono: r.telefono,
            email: r.email,
            departamento: resolveDepto(r.circuitoId),
            circuitoId: r.circuitoId,
            rol: r.rol,
            usuarioUid: null,
            creadoPorUid: currentUid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
      }
    }
    await commitBatchInChunks(refOps, 'seed_jujuy/referentes');

    const volMap = new Map<string, Voluntario>();
    for (const d of existingVol.docs) volMap.set(d.id, d.data() as Voluntario);

    const volOps: BatchOperation[] = [];
    for (const [id, v] of volMap.entries()) {
      if (!v.departamento) {
        volOps.push((batch) =>
          batch.update(doc(db, 'voluntarios', id), {
            departamento: resolveDepto(v.circuitoId),
            updatedAt: serverTimestamp(),
          })
        );
      }
    }
    for (const v of SEED_VOLUNTARIOS) {
      if (!volMap.has(v.id)) {
        volOps.push((batch) =>
          batch.set(doc(db, 'voluntarios', v.id), {
            id: v.id,
            nombre: v.nombre,
            telefono: v.telefono,
            departamento: resolveDepto(v.circuitoId),
            circuitoId: v.circuitoId,
            tarea: v.tarea,
            activo: v.activo,
            referenteUid: null,
            creadoPorUid: currentUid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
      }
    }
    await commitBatchInChunks(volOps, 'seed_jujuy/voluntarios');

    const accMap = new Map<string, AccionTerritorial>();
    for (const d of existingAcc.docs) accMap.set(d.id, d.data() as AccionTerritorial);

    const accOps: BatchOperation[] = [];
    for (const [id, a] of accMap.entries()) {
      if (!a.departamento) {
        accOps.push((batch) =>
          batch.update(doc(db, 'acciones', id), {
            departamento: resolveDepto(a.circuitoId),
          })
        );
      }
    }
    for (const a of SEED_ACCIONES) {
      if (!accMap.has(a.id)) {
        accOps.push((batch) =>
          batch.set(doc(db, 'acciones', a.id), {
            id: a.id,
            departamento: resolveDepto(a.circuitoId),
            circuitoId: a.circuitoId,
            tipo: a.tipo,
            fecha: formatDateDaysAgo(a.daysAgo),
            descripcion: a.descripcion,
            referenteId: a.referenteId,
            referenteUid: null,
            creadoPorUid: currentUid,
            createdAt: serverTimestamp(),
          })
        );
      }
    }
    await commitBatchInChunks(accOps, 'seed_jujuy/acciones');
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('{')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, 'seed_jujuy');
  }
}

export interface ScopeParams {
  rol: RolUsuario;
  departamento: DepartamentoJujuy | null;
  circuitoId: string | null;
}

export function subscribeCircuitos(
  scope: ScopeParams,
  onData: (items: Circuito[]) => void
): Unsubscribe {
  const col = collection(db, 'circuitos');
  let q;
  if (isProvincialAdminRole(scope.rol)) {
    q = query(col, where('numero', '>=', 1));
  } else if (scope.rol === 'coord_departamento' && scope.departamento) {
    q = query(col, where('departamento', '==', scope.departamento));
  } else if (scope.rol === 'referente' && scope.circuitoId) {
    q = query(col, where('id', '==', scope.circuitoId));
  } else {
    onData([]);
    return () => {};
  }

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => d.data() as Circuito)
        .sort((a, b) => a.numero - b.numero);
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'circuitos');
    }
  );
}

export function subscribeEscuelas(
  scope: ScopeParams,
  onData: (items: EscuelaVotacion[]) => void
): Unsubscribe {
  const col = collection(db, 'escuelas');
  let q;
  if (isProvincialAdminRole(scope.rol)) {
    q = query(col, where('cantidadMesas', '>=', 1));
  } else if (scope.rol === 'coord_departamento' && scope.departamento) {
    q = query(col, where('departamento', '==', scope.departamento));
  } else if (scope.rol === 'referente' && scope.circuitoId) {
    q = query(col, where('circuitoId', '==', scope.circuitoId));
  } else {
    onData([]);
    return () => {};
  }

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => d.data() as EscuelaVotacion)
        .sort((a, b) => a.mesasDesde - b.mesasDesde);
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'escuelas');
    }
  );
}

export function subscribeReferentes(
  scope: ScopeParams,
  onData: (items: Referente[]) => void
): Unsubscribe {
  const col = collection(db, 'referentes');
  let q;
  if (isProvincialAdminRole(scope.rol)) {
    q = col;
  } else if (scope.rol === 'coord_departamento' && scope.departamento) {
    q = query(col, where('departamento', '==', scope.departamento));
  } else if (scope.rol === 'referente' && scope.circuitoId) {
    q = query(col, where('circuitoId', '==', scope.circuitoId));
  } else {
    onData([]);
    return () => {};
  }

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => d.data() as Referente)
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'referentes');
    }
  );
}

export function subscribeVoluntarios(
  scope: ScopeParams,
  onData: (items: Voluntario[]) => void
): Unsubscribe {
  const col = collection(db, 'voluntarios');
  let q;
  if (isProvincialAdminRole(scope.rol)) {
    q = col;
  } else if (scope.rol === 'coord_departamento' && scope.departamento) {
    q = query(col, where('departamento', '==', scope.departamento));
  } else if (scope.rol === 'referente' && scope.circuitoId) {
    q = query(col, where('circuitoId', '==', scope.circuitoId));
  } else {
    onData([]);
    return () => {};
  }

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => d.data() as Voluntario)
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'voluntarios');
    }
  );
}

export function subscribeAcciones(
  scope: ScopeParams,
  onData: (items: AccionTerritorial[]) => void
): Unsubscribe {
  const col = collection(db, 'acciones');
  let q;
  if (isProvincialAdminRole(scope.rol)) {
    q = col;
  } else if (scope.rol === 'coord_departamento' && scope.departamento) {
    q = query(col, where('departamento', '==', scope.departamento));
  } else if (scope.rol === 'referente' && scope.circuitoId) {
    q = query(col, where('circuitoId', '==', scope.circuitoId));
  } else {
    onData([]);
    return () => {};
  }

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => d.data() as AccionTerritorial)
        .sort((a, b) => b.fecha.localeCompare(a.fecha));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'acciones');
    }
  );
}

// Suscripciones de Administración y Seguridad (solo super_admin / admin_general)
export function subscribeUsers(onData: (items: UsuarioPerfil[]) => void): Unsubscribe {
  return onSnapshot(
    collection(db, 'users'),
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => d.data() as UsuarioPerfil)
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'users');
    }
  );
}

export function subscribeAdmins(onData: (items: AdminUser[]) => void): Unsubscribe {
  return onSnapshot(
    collection(db, 'admins'),
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => d.data() as AdminUser)
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'admins');
    }
  );
}

export function subscribeInvitaciones(
  onData: (items: InvitacionAcceso[]) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, 'invitaciones'),
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => d.data() as InvitacionAcceso)
        .sort((a, b) => {
          const tA = a.createdAt?.toMillis() ?? 0;
          const tB = b.createdAt?.toMillis() ?? 0;
          return tB - tA;
        });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'invitaciones');
    }
  );
}

export function subscribeAuditLogs(onData: (items: AuditLog[]) => void): Unsubscribe {
  return onSnapshot(
    collection(db, 'audit_logs'),
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => d.data() as AuditLog)
        .sort((a, b) => {
          const tA = a.createdAt?.toMillis() ?? 0;
          const tB = b.createdAt?.toMillis() ?? 0;
          return tB - tA;
        })
        .slice(0, 100);
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'audit_logs');
    }
  );
}

// Gestión de Invitaciones, Usuarios y Cupo de Administradores
export async function createInvitacion(
  input: {
    email: string;
    rol: 'coord_departamento' | 'referente';
    departamento: DepartamentoJujuy;
    seccional?: string | null;
    circuitoId?: string | null;
    nota?: string | null;
  },
  actor: { uid: string; email: string; rol: string }
): Promise<InvitacionAcceso> {
  const id = generateId('inv');
  const path = `invitaciones/${id}`;
  try {
    const email = clampStr(input.email.toLowerCase(), 3, 200, 'Correo electrónico');
    if (!email.includes('@')) {
      throw new Error('Ingresá un correo electrónico válido.');
    }
    if (input.rol === 'referente' && !input.circuitoId) {
      throw new Error('Para invitar a un Referente debés seleccionar un circuito.');
    }

    const codigo = generateInviteCode();
    const seccional = input.seccional?.trim()
      ? input.seccional.trim().slice(0, 120)
      : null;
    const circuitoId =
      input.rol === 'referente' && input.circuitoId
        ? sanitizeId(input.circuitoId, 'circuito')
        : null;
    const nota = input.nota?.trim() ? input.nota.trim().slice(0, 200) : null;

    await setDoc(doc(db, 'invitaciones', id), {
      id,
      codigo,
      email,
      rol: input.rol,
      departamento: input.departamento,
      seccional,
      circuitoId,
      nota,
      estado: 'pendiente',
      creadoPorUid: actor.uid,
      usadoPorUid: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await registrarAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRol: actor.rol,
      accion: 'CREAR_INVITACION',
      entidad: 'invitaciones',
      entidadId: id,
      detalle: `Invitación ${codigo} emitida para ${email} (${input.rol} · ${input.departamento}).`,
      departamento: input.departamento,
    });

    const created = await getDoc(doc(db, 'invitaciones', id));
    return created.data() as InvitacionAcceso;
  } catch (error) {
    if (error instanceof Error && !error.message.includes('permission')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function revocarInvitacion(
  id: string,
  email: string,
  departamento: DepartamentoJujuy,
  actor: { uid: string; email: string; rol: string }
): Promise<void> {
  const path = `invitaciones/${id}`;
  try {
    await updateDoc(doc(db, 'invitaciones', id), {
      estado: 'revocada',
      updatedAt: serverTimestamp(),
    });
    await registrarAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRol: actor.rol,
      accion: 'REVOCAR_INVITACION',
      entidad: 'invitaciones',
      entidadId: id,
      detalle: `Invitación revocada para ${email}.`,
      departamento,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function actualizarAccesoUsuario(
  target: UsuarioPerfil,
  input: {
    rol: 'coord_departamento' | 'referente';
    estadoAcceso: EstadoAcceso;
    departamento: DepartamentoJujuy | null;
    seccional?: string | null;
    circuitoId?: string | null;
  },
  actor: { uid: string; email: string; rol: string }
): Promise<void> {
  const path = `users/${target.uid}`;
  try {
    if (input.estadoAcceso === 'aprobado') {
      if (!input.departamento) {
        throw new Error('Asigná un departamento antes de aprobar al usuario.');
      }
      if (input.rol === 'referente' && !input.circuitoId) {
        throw new Error('Asigná un circuito al Referente antes de aprobarlo.');
      }
    }

    const circuitoId =
      input.rol === 'referente' && input.circuitoId
        ? sanitizeId(input.circuitoId, 'circuito')
        : null;
    const seccional = input.seccional?.trim()
      ? input.seccional.trim().slice(0, 120)
      : null;

    await updateDoc(doc(db, 'users', target.uid), {
      rol: input.rol,
      estadoAcceso: input.estadoAcceso,
      departamento: input.departamento ?? null,
      seccional,
      circuitoId,
      aprobadoPorUid: actor.uid,
      updatedAt: serverTimestamp(),
    });

    await registrarAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRol: actor.rol,
      accion:
        input.estadoAcceso === 'revocado'
          ? 'REVOCAR_USUARIO'
          : input.estadoAcceso === 'aprobado'
          ? 'APROBAR_USUARIO'
          : 'ACTUALIZAR_USUARIO',
      entidad: 'users',
      entidadId: target.uid,
      detalle: `${target.email} → estado: ${input.estadoAcceso}, rol: ${input.rol}, depto: ${input.departamento ?? 'Sin asignar'}.`,
      departamento: input.departamento ?? null,
    });
  } catch (error) {
    if (error instanceof Error && !error.message.includes('permission')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function gestionarAdminGeneral(
  target: UsuarioPerfil,
  accion: 'promover' | 'revocar',
  activeAdminsCount: number,
  actor: { uid: string; email: string; rol: string }
): Promise<void> {
  const path = `admins/${target.uid}`;
  try {
    if (accion === 'promover' && activeAdminsCount >= MAX_ADMIN_GENERALES) {
      throw new Error(
        `Se alcanzó el límite máximo de ${MAX_ADMIN_GENERALES} Administradores Generales activos.`
      );
    }
    if (target.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
      throw new Error('No se puede modificar al Super Administrador principal.');
    }

    const batch = writeBatch(db);
    const adminRef = doc(db, 'admins', target.uid);
    const userRef = doc(db, 'users', target.uid);
    const existingAdminSnap = await getDoc(adminRef);

    if (accion === 'promover') {
      if (existingAdminSnap.exists()) {
        batch.update(adminRef, {
          nombre: target.nombre.slice(0, 120),
          nivel: 'admin_general',
          activo: true,
          asignadoPorUid: actor.uid,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(adminRef, {
          uid: target.uid,
          email: target.email.toLowerCase().slice(0, 200),
          nombre: target.nombre.slice(0, 120),
          nivel: 'admin_general',
          activo: true,
          asignadoPorUid: actor.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      batch.update(userRef, {
        rol: 'admin_general',
        estadoAcceso: 'aprobado',
        departamento: null,
        seccional: null,
        circuitoId: null,
        aprobadoPorUid: actor.uid,
        updatedAt: serverTimestamp(),
      });
    } else {
      if (existingAdminSnap.exists()) {
        batch.update(adminRef, {
          activo: false,
          asignadoPorUid: actor.uid,
          updatedAt: serverTimestamp(),
        });
      }
      batch.update(userRef, {
        rol: 'referente',
        estadoAcceso: 'revocado',
        aprobadoPorUid: actor.uid,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();

    await registrarAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRol: actor.rol,
      accion: accion === 'promover' ? 'PROMOVER_ADMIN_GENERAL' : 'REVOCAR_ADMIN_GENERAL',
      entidad: 'admins',
      entidadId: target.uid,
      detalle:
        accion === 'promover'
          ? `${target.email} habilitado como Administrador General.`
          : `${target.email} revocado como Administrador General.`,
      departamento: null,
    });
  } catch (error) {
    if (error instanceof Error && !error.message.includes('permission')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// CRUD Escuelas de Votación
export async function createEscuela(
  input: {
    nombre: string;
    direccion: string;
    departamento: DepartamentoJujuy;
    seccional: string;
    circuitoId: string;
    mesasDesde: number;
    mesasHasta: number;
    electores: number;
    lat: number;
    lng: number;
    estadoFiscales: EstadoFiscales;
    fiscalesAsignados: number;
    responsableNombre?: string | null;
  },
  creadoPorUid: string
): Promise<string> {
  const id = generateId('esc');
  const path = `escuelas/${id}`;
  try {
    const nombre = clampStr(input.nombre, 2, 160, 'Nombre de la escuela');
    const direccion = clampStr(input.direccion, 2, 160, 'Dirección');
    const seccional = clampStr(input.seccional, 2, 120, 'Seccional');
    const circuitoId = sanitizeId(input.circuitoId, 'circuito');
    const mesasDesde = Math.max(1, Math.round(input.mesasDesde));
    const mesasHasta = Math.max(mesasDesde, Math.round(input.mesasHasta));
    const cantidadMesas = Math.min(200, mesasHasta - mesasDesde + 1);
    const electores = Math.max(1, Math.min(100000, Math.round(input.electores)));
    const fiscalesAsignados = Math.max(0, Math.min(500, Math.round(input.fiscalesAsignados)));
    const responsableNombre = input.responsableNombre?.trim()
      ? input.responsableNombre.trim().slice(0, 120)
      : null;

    await setDoc(doc(db, 'escuelas', id), {
      id,
      nombre,
      direccion,
      departamento: input.departamento,
      seccional,
      circuitoId,
      mesasDesde,
      mesasHasta,
      cantidadMesas,
      electores,
      lat: Number(input.lat),
      lng: Number(input.lng),
      estadoFiscales: input.estadoFiscales,
      fiscalesAsignados,
      responsableNombre,
      creadoPorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateEscuela(
  id: string,
  input: {
    nombre: string;
    direccion: string;
    departamento: DepartamentoJujuy;
    seccional: string;
    circuitoId: string;
    mesasDesde: number;
    mesasHasta: number;
    electores: number;
    lat: number;
    lng: number;
    estadoFiscales: EstadoFiscales;
    fiscalesAsignados: number;
    responsableNombre?: string | null;
  },
  isAdminUser: boolean
): Promise<void> {
  const path = `escuelas/${id}`;
  try {
    const responsableNombre = input.responsableNombre?.trim()
      ? input.responsableNombre.trim().slice(0, 120)
      : null;
    const fiscalesAsignados = Math.max(0, Math.min(500, Math.round(input.fiscalesAsignados)));

    if (!isAdminUser) {
      await updateDoc(doc(db, 'escuelas', id), {
        estadoFiscales: input.estadoFiscales,
        fiscalesAsignados,
        responsableNombre,
        updatedAt: serverTimestamp(),
      });
      return;
    }

    const nombre = clampStr(input.nombre, 2, 160, 'Nombre de la escuela');
    const direccion = clampStr(input.direccion, 2, 160, 'Dirección');
    const seccional = clampStr(input.seccional, 2, 120, 'Seccional');
    const circuitoId = sanitizeId(input.circuitoId, 'circuito');
    const mesasDesde = Math.max(1, Math.round(input.mesasDesde));
    const mesasHasta = Math.max(mesasDesde, Math.round(input.mesasHasta));
    const cantidadMesas = Math.min(200, mesasHasta - mesasDesde + 1);
    const electores = Math.max(1, Math.min(100000, Math.round(input.electores)));

    await updateDoc(doc(db, 'escuelas', id), {
      nombre,
      direccion,
      departamento: input.departamento,
      seccional,
      circuitoId,
      mesasDesde,
      mesasHasta,
      cantidadMesas,
      electores,
      lat: Number(input.lat),
      lng: Number(input.lng),
      estadoFiscales: input.estadoFiscales,
      fiscalesAsignados,
      responsableNombre,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteEscuela(id: string): Promise<void> {
  const path = `escuelas/${id}`;
  try {
    await deleteDoc(doc(db, 'escuelas', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// CRUD Referentes
export async function createReferente(
  input: {
    nombre: string;
    telefono: string;
    email?: string;
    departamento: DepartamentoJujuy;
    circuitoId: string;
    rol: RolReferente;
  },
  creadoPorUid: string
): Promise<string> {
  const id = generateId('ref');
  const path = `referentes/${id}`;
  try {
    const nombre = clampStr(input.nombre, 2, 120, 'Nombre del referente');
    const telefono = clampStr(input.telefono, 6, 40, 'Teléfono');
    const email = input.email?.trim() ? input.email.trim().slice(0, 200) : null;
    const circuitoId = sanitizeId(input.circuitoId, 'circuito');

    const batch = writeBatch(db);
    batch.set(doc(db, 'referentes', id), {
      id,
      nombre,
      telefono,
      email,
      departamento: input.departamento,
      circuitoId,
      rol: input.rol,
      usuarioUid: null,
      creadoPorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'circuitos', circuitoId), {
      referenteId: id,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateReferente(
  id: string,
  input: {
    nombre: string;
    telefono: string;
    email?: string | null;
    departamento: DepartamentoJujuy;
    circuitoId: string;
    rol: RolReferente;
  }
): Promise<void> {
  const path = `referentes/${id}`;
  try {
    const nombre = clampStr(input.nombre, 2, 120, 'Nombre del referente');
    const telefono = clampStr(input.telefono, 6, 40, 'Teléfono');
    const email = input.email?.trim() ? input.email.trim().slice(0, 200) : null;
    const circuitoId = sanitizeId(input.circuitoId, 'circuito');

    await updateDoc(doc(db, 'referentes', id), {
      nombre,
      telefono,
      email,
      departamento: input.departamento,
      circuitoId,
      rol: input.rol,
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'circuitos', circuitoId), {
      referenteId: id,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteReferente(
  id: string,
  circuitoId?: string
): Promise<void> {
  const path = `referentes/${id}`;
  try {
    await deleteDoc(doc(db, 'referentes', id));
    if (circuitoId) {
      const circSnap = await getDoc(doc(db, 'circuitos', circuitoId));
      if (circSnap.exists() && circSnap.data().referenteId === id) {
        await updateDoc(doc(db, 'circuitos', circuitoId), {
          referenteId: null,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// CRUD Voluntarios
export async function createVoluntario(
  input: {
    nombre: string;
    telefono: string;
    departamento: DepartamentoJujuy;
    circuitoId: string;
    tarea: string;
    activo: boolean;
    referenteUid?: string | null;
  },
  creadoPorUid: string
): Promise<string> {
  const id = generateId('vol');
  const path = `voluntarios/${id}`;
  try {
    const nombre = clampStr(input.nombre, 2, 120, 'Nombre del voluntario');
    const telefono = clampStr(input.telefono, 6, 40, 'Contacto');
    const tarea = clampStr(input.tarea, 2, 200, 'Tarea asignada');
    const circuitoId = sanitizeId(input.circuitoId, 'circuito');

    await setDoc(doc(db, 'voluntarios', id), {
      id,
      nombre,
      telefono,
      departamento: input.departamento,
      circuitoId,
      tarea,
      activo: Boolean(input.activo),
      referenteUid: input.referenteUid ?? null,
      creadoPorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateVoluntario(
  id: string,
  input: {
    nombre: string;
    telefono: string;
    departamento: DepartamentoJujuy;
    circuitoId: string;
    tarea: string;
    activo: boolean;
  },
  canChangeCircuito: boolean
): Promise<void> {
  const path = `voluntarios/${id}`;
  try {
    const nombre = clampStr(input.nombre, 2, 120, 'Nombre del voluntario');
    const telefono = clampStr(input.telefono, 6, 40, 'Contacto');
    const tarea = clampStr(input.tarea, 2, 200, 'Tarea asignada');
    const circuitoId = sanitizeId(input.circuitoId, 'circuito');

    const payload: Record<string, unknown> = {
      nombre,
      telefono,
      tarea,
      activo: Boolean(input.activo),
      updatedAt: serverTimestamp(),
    };
    if (canChangeCircuito) {
      payload.circuitoId = circuitoId;
    }

    await updateDoc(doc(db, 'voluntarios', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteVoluntario(id: string): Promise<void> {
  const path = `voluntarios/${id}`;
  try {
    await deleteDoc(doc(db, 'voluntarios', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Registro de Acciones Territoriales
export async function createAccion(
  input: {
    departamento: DepartamentoJujuy;
    circuitoId: string;
    tipo: TipoAccion;
    fecha: string;
    descripcion: string;
    referenteId: string;
    referenteUid?: string | null;
  },
  creadoPorUid: string
): Promise<string> {
  const id = generateId('acc');
  const path = `acciones/${id}`;
  try {
    const circuitoId = sanitizeId(input.circuitoId, 'circuito');
    const referenteId = sanitizeId(input.referenteId, 'ref');
    const descripcion = clampStr(input.descripcion, 3, 500, 'Descripción');
    const fecha = /^\d{4}-\d{2}-\d{2}$/.test(input.fecha)
      ? input.fecha
      : new Date().toISOString().slice(0, 10);

    await setDoc(doc(db, 'acciones', id), {
      id,
      departamento: input.departamento,
      circuitoId,
      tipo: input.tipo,
      fecha,
      descripcion,
      referenteId,
      referenteUid: input.referenteUid ?? null,
      creadoPorUid,
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteAccion(id: string): Promise<void> {
  const path = `acciones/${id}`;
  try {
    await deleteDoc(doc(db, 'acciones', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
