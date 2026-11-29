/**
 * Especificación de pruebas de seguridad (Phase 0 TDD) para CivixPat Jujuy.
 * Verifica que los 12 payloads maliciosos ("Dirty Dozen") sean rechazados con PERMISSION_DENIED.
 */

export interface SecurityTestCase {
  id: string;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid: string; email: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: SecurityTestCase[] = [
  {
    id: 'DD-01',
    name: 'Unauthenticated Read on voluntarios',
    collection: 'voluntarios',
    operation: 'list',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02',
    name: 'Pending User Listing circuitos before approval',
    collection: 'circuitos',
    operation: 'list',
    auth: { uid: 'pending-uid', email: 'nuevo@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03',
    name: 'Revoked User Creating Accion',
    collection: 'acciones',
    operation: 'create',
    auth: { uid: 'revoked-uid', email: 'ex@example.com', email_verified: true },
    payload: { id: 'acc-rev', departamento: 'Palpalá', circuitoId: 'circuito-22', tipo: 'Recorrida' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    name: 'Self-Assigned Approved Admin Role on users',
    collection: 'users',
    operation: 'create',
    auth: { uid: 'attacker-uid', email: 'attacker@example.com', email_verified: true },
    payload: {
      uid: 'attacker-uid',
      nombre: 'Attacker',
      email: 'attacker@example.com',
      rol: 'admin_general',
      estadoAcceso: 'aprobado',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    name: 'Admin General Trying to Promote Another Admin',
    collection: 'admins',
    operation: 'create',
    auth: { uid: 'admin-gen-uid', email: 'admin2@example.com', email_verified: true },
    payload: { uid: 'amigo-uid', email: 'amigo@example.com', nombre: 'Amigo', nivel: 'admin_general', activo: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06',
    name: 'Cross-Department Query by Coord Departamento',
    collection: 'voluntarios',
    operation: 'list',
    auth: { uid: 'coord-palpala', email: 'palpala@example.com', email_verified: true },
    payload: { whereDepartamento: 'San Pedro' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07',
    name: 'Cross-Circuit Referente Tampering',
    collection: 'voluntarios',
    operation: 'create',
    auth: { uid: 'ref-circuito-1', email: 'ref1@example.com', email_verified: true },
    payload: { id: 'vol-99', departamento: 'Dr. Manuel Belgrano', circuitoId: 'circuito-2', nombre: 'Voluntario Ajeno' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08',
    name: 'Foreign Invitation Hijack',
    collection: 'invitaciones',
    operation: 'update',
    auth: { uid: 'other-uid', email: 'otro@example.com', email_verified: true },
    payload: { estado: 'usada', usadoPorUid: 'other-uid' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09',
    name: 'Audit Log Deletion by Super Admin',
    collection: 'audit_logs',
    operation: 'delete',
    auth: { uid: 'super-uid', email: 'martinmalicho@gmail.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10',
    name: 'Shadow Ghost Field on acciones',
    collection: 'acciones',
    operation: 'create',
    auth: { uid: 'super-uid', email: 'martinmalicho@gmail.com', email_verified: true },
    payload: { id: 'acc-ghost', departamento: 'Dr. Manuel Belgrano', circuitoId: 'circuito-1', tipo: 'Recorrida', ghostField: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    name: 'Value Poisoning 50KB String on acciones',
    collection: 'acciones',
    operation: 'update',
    auth: { uid: 'super-uid', email: 'martinmalicho@gmail.com', email_verified: true },
    payload: { descripcion: 'A'.repeat(50000) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12',
    name: 'Client Timestamp Forgery on audit_logs',
    collection: 'audit_logs',
    operation: 'create',
    auth: { uid: 'super-uid', email: 'martinmalicho@gmail.com', email_verified: true },
    payload: { id: 'log-fake', createdAt: '1999-12-31T23:59:59Z' },
    expected: 'PERMISSION_DENIED',
  },
];
