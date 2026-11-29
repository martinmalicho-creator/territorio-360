# Especificación de Seguridad - CivixPat Jujuy (RBAC 4 Niveles + Invitaciones)

## 1. Invariantes de Datos (Data Invariants)
1. **Propiedad e Identidad:** Ningún usuario puede suplantar el `uid` de otro usuario en `users/{uid}`, `actorUid` en `audit_logs`, o `creadoPorUid` en `escuelas`, `referentes`, `voluntarios`, `acciones` o `invitaciones`.
2. **Prevención de Auto-Promoción y Auto-Aprobación (RBAC):**
   - Un usuario sin invitación válida solo puede crear su propio `/users/{uid}` en estado `pendiente`, con rol `referente` y sin jurisdicción (`departamento: null`, `circuitoId: null`).
   - Solo un `super_admin` puede crear, modificar o revocar registros en `/admins/{uid}` (`super_admin` o `admin_general`).
   - El reclamo de `/invitaciones/{invId}` exige atomicidad (`getAfter` en `/invitaciones/{invId}`) y coincidencia estricta de `email`, `rol`, `departamento` y `circuitoId`.
3. **Compartimentación Territorial Estricta (Zero Cross-Jurisdiction Leakage):**
   - Usuarios `pendiente` o `revocado` tienen acceso denegado a todas las colecciones operativas (`circuitos`, `escuelas`, `referentes`, `voluntarios`, `acciones`).
   - `referente` solo lee y escribe documentos cuyo `circuitoId` coincide con su `circuitoId` aprobado.
   - `coord_departamento` solo lee y escribe documentos cuyo `departamento` coincide con su `departamento` aprobado.
   - `admin_general` y `super_admin` acceden a toda la provincia; solo `super_admin` puede eliminar `circuitos`, `escuelas` y gestionar `/admins`.
4. **Inmutabilidad de Auditoría (`/audit_logs`):** Ningún rol (ni siquiera `super_admin`) puede editar ni borrar registros de auditoría (`allow update, delete: if false;`).
5. **Integridad Referencial, Temporal y Límites de Tamaño:** Todos los IDs cumplen `^[a-zA-Z0-9_-]+$` (máx. 128 chars), strings con límites estrictos y timestamps validados contra `request.time`.

## 2. "Dirty Dozen" Payloads (12 Vectores de Ataque)
1. **Unauthenticated Read/Write:** Leer `/voluntarios` o `/invitaciones` sin `request.auth`. -> `PERMISSION_DENIED`
2. **Pending User Data Scraping:** Usuario autenticado en estado `pendiente` intentando listar `/circuitos` o `/escuelas`. -> `PERMISSION_DENIED`
3. **Revoked User Access:** Usuario con `estadoAcceso: "revocado"` intentando leer o crear en `/acciones`. -> `PERMISSION_DENIED`
4. **Privilege Escalation (Self-Admin / Self-Approve):** Usuario nuevo intentando crear `/users/{uid}` con `estadoAcceso: "aprobado"` o `rol: "admin_general"` sin invitación atómica. -> `PERMISSION_DENIED`
5. **Admin General Modifying Admins:** Un `admin_general` (no `super_admin`) intentando crear o borrar otro documento en `/admins/{uid}`. -> `PERMISSION_DENIED`
6. **Cross-Department Tampering:** Un `coord_departamento` de `Palpalá` intentando leer o crear un voluntario en `San Pedro`. -> `PERMISSION_DENIED`
7. **Cross-Circuit Referente Tampering:** Un `referente` del `circuito-1` intentando leer o escribir en `circuito-2`. -> `PERMISSION_DENIED`
8. **Foreign Invitation Hijack:** Usuario `otro@gmail.com` intentando reclamar una invitación emitida para `referente@gmail.com`. -> `PERMISSION_DENIED`
9. **Audit Log Tampering:** Un `super_admin` intentando modificar o eliminar un documento de `/audit_logs/{id}`. -> `PERMISSION_DENIED`
10. **Shadow Ghost Field Injection:** Enviar un campo no declarado (`bypass: true`) al crear o actualizar en cualquier colección. -> `PERMISSION_DENIED`
11. **ID & Value Poisoning:** Inyectar IDs con `/` o `descripcion` de 50KB en `/acciones`. -> `PERMISSION_DENIED`
12. **Client Timestamp Forgery:** Enviar `createdAt` o `updatedAt` distinto de `request.time`. -> `PERMISSION_DENIED`
