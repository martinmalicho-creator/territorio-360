import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  KeyRound,
  ShieldCheck,
  UserCheck,
  UserPlus,
  UserX,
} from 'lucide-react';
import { DEPARTAMENTOS_JUJUY } from '../data/jujuyCircuitsSeed';
import {
  actualizarAccesoUsuario,
  createInvitacion,
  gestionarAdminGeneral,
  MAX_ADMIN_GENERALES,
  revocarInvitacion,
  subscribeAdmins,
  subscribeAuditLogs,
  subscribeInvitaciones,
  subscribeUsers,
} from '../services/firestoreService';
import type {
  AdminUser,
  AuditLog,
  Circuito,
  DepartamentoJujuy,
  EstadoAcceso,
  InvitacionAcceso,
  RolUsuario,
  UsuarioPerfil,
} from '../types';

interface AccesosViewProps {
  circuitos: Circuito[];
  currentUser: { uid: string; email: string; rol: string };
  isSuperAdmin: boolean;
}

const ROL_LABEL: Record<RolUsuario, string> = {
  super_admin: 'Super Administrador',
  admin_general: 'Administrador General',
  coord_departamento: 'Coord. de Departamento',
  referente: 'Referente de Circuito',
  coordinador: 'Administrador General',
};

const ESTADO_LABEL: Record<EstadoAcceso, string> = {
  aprobado: 'Aprobado',
  pendiente: 'Pendiente',
  revocado: 'Revocado',
};

export function AccesosView({
  circuitos,
  currentUser,
  isSuperAdmin,
}: AccesosViewProps) {
  const [usuarios, setUsuarios] = useState<UsuarioPerfil[]>([]);
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [invitaciones, setInvitaciones] = useState<InvitacionAcceso[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  const [invEmail, setInvEmail] = useState('');
  const [invRol, setInvRol] = useState<'coord_departamento' | 'referente'>('referente');
  const [invDepto, setInvDepto] = useState<DepartamentoJujuy>('Dr. Manuel Belgrano');
  const [invSeccional, setInvSeccional] = useState('');
  const [invCircuitoId, setInvCircuitoId] = useState('');
  const [invNota, setInvNota] = useState('');
  const [creatingInv, setCreatingInv] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [editingUser, setEditingUser] = useState<UsuarioPerfil | null>(null);
  const [editRol, setEditRol] = useState<'coord_departamento' | 'referente'>('referente');
  const [editEstado, setEditEstado] = useState<EstadoAcceso>('aprobado');
  const [editDepto, setEditDepto] = useState<DepartamentoJujuy>('Dr. Manuel Belgrano');
  const [editSeccional, setEditSeccional] = useState('');
  const [editCircuitoId, setEditCircuitoId] = useState('');
  const [savingUser, setSavingUser] = useState(false);

  useEffect(() => {
    const unsubU = subscribeUsers(setUsuarios);
    const unsubA = subscribeAdmins(setAdmins);
    const unsubI = subscribeInvitaciones(setInvitaciones);
    const unsubL = subscribeAuditLogs(setAuditLogs);
    return () => {
      unsubU();
      unsubA();
      unsubI();
      unsubL();
    };
  }, []);

  const circuitosPorDeptoInv = useMemo(
    () => circuitos.filter((c) => c.departamento === invDepto),
    [circuitos, invDepto]
  );

  const circuitosPorDeptoEdit = useMemo(
    () => circuitos.filter((c) => c.departamento === editDepto),
    [circuitos, editDepto]
  );

  useEffect(() => {
    if (invRol === 'referente') {
      if (!circuitosPorDeptoInv.some((c) => c.id === invCircuitoId)) {
        setInvCircuitoId(circuitosPorDeptoInv[0]?.id ?? '');
      }
    }
  }, [invRol, invDepto, circuitosPorDeptoInv, invCircuitoId]);

  useEffect(() => {
    if (editRol === 'referente') {
      if (!circuitosPorDeptoEdit.some((c) => c.id === editCircuitoId)) {
        setEditCircuitoId(circuitosPorDeptoEdit[0]?.id ?? '');
      }
    }
  }, [editRol, editDepto, circuitosPorDeptoEdit, editCircuitoId]);

  const circuitosMap = useMemo(() => {
    const map = new Map<string, Circuito>();
    for (const c of circuitos) map.set(c.id, c);
    return map;
  }, [circuitos]);

  const activeAdminGenerales = useMemo(
    () => admins.filter((a) => a.activo && a.nivel === 'admin_general'),
    [admins]
  );

  const usuariosOrdenados = useMemo(() => {
    const rank = (u: UsuarioPerfil) => {
      if (u.estadoAcceso === 'pendiente') return 0;
      if (u.estadoAcceso === 'aprobado') return 1;
      return 2;
    };
    return [...usuarios].sort((a, b) => rank(a) - rank(b));
  }, [usuarios]);

  const pendingCount = useMemo(
    () => usuarios.filter((u) => u.estadoAcceso === 'pendiente').length,
    [usuarios]
  );

  const territorialApprovedCount = useMemo(
    () =>
      usuarios.filter(
        (u) =>
          u.estadoAcceso === 'aprobado' &&
          (u.rol === 'coord_departamento' || u.rol === 'referente')
      ).length,
    [usuarios]
  );

  const handleCreateInvitacion = async (e: FormEvent) => {
    e.preventDefault();
    setCreatingInv(true);
    setFeedback(null);
    try {
      const created = await createInvitacion(
        {
          email: invEmail,
          rol: invRol,
          departamento: invDepto,
          seccional: invSeccional || null,
          circuitoId: invRol === 'referente' ? invCircuitoId : null,
          nota: invNota || null,
        },
        currentUser
      );
      setInvEmail('');
      setInvSeccional('');
      setInvNota('');
      setFeedback({
        type: 'ok',
        text: `Invitación creada (${created.codigo}) para ${created.email}. Ya puede ingresar con Google o validar ese código.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'No se pudo generar la invitación.',
      });
    } finally {
      setCreatingInv(false);
    }
  };

  const handleCopyCode = async (inv: InvitacionAcceso) => {
    try {
      await navigator.clipboard.writeText(inv.codigo);
      setCopiedId(inv.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setFeedback({ type: 'ok', text: `Código de invitación: ${inv.codigo}` });
    }
  };

  const openEditUser = (u: UsuarioPerfil) => {
    setEditingUser(u);
    setEditRol(u.rol === 'coord_departamento' ? 'coord_departamento' : 'referente');
    setEditEstado(u.estadoAcceso === 'revocado' ? 'revocado' : 'aprobado');
    setEditDepto(u.departamento ?? 'Dr. Manuel Belgrano');
    setEditSeccional(u.seccional ?? '');
    setEditCircuitoId(u.circuitoId ?? '');
    setFeedback(null);
  };

  const handleSaveUserAccess = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setSavingUser(true);
    setFeedback(null);
    try {
      await actualizarAccesoUsuario(
        editingUser,
        {
          rol: editRol,
          estadoAcceso: editEstado,
          departamento: editDepto,
          seccional: editSeccional || null,
          circuitoId: editRol === 'referente' ? editCircuitoId : null,
        },
        currentUser
      );
      setEditingUser(null);
      setFeedback({
        type: 'ok',
        text: `Permisos actualizados para ${editingUser.email}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Error al actualizar permisos.',
      });
    } finally {
      setSavingUser(false);
    }
  };

  const handleQuickRevoke = async (u: UsuarioPerfil) => {
    setFeedback(null);
    try {
      if (u.rol === 'admin_general') {
        await gestionarAdminGeneral(
          u,
          'revocar',
          activeAdminGenerales.length,
          currentUser
        );
      } else {
        await actualizarAccesoUsuario(
          u,
          {
            rol: u.rol === 'coord_departamento' ? 'coord_departamento' : 'referente',
            estadoAcceso: 'revocado',
            departamento: u.departamento,
            seccional: u.seccional,
            circuitoId: u.circuitoId,
          },
          currentUser
        );
      }
      setFeedback({
        type: 'ok',
        text: `Acceso revocado de inmediato para ${u.email}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'No se pudo revocar el acceso.',
      });
    }
  };

  const handlePromoverAdmin = async (u: UsuarioPerfil) => {
    setFeedback(null);
    try {
      await gestionarAdminGeneral(
        u,
        'promover',
        activeAdminGenerales.length,
        currentUser
      );
      setFeedback({
        type: 'ok',
        text: `${u.email} fue habilitado como Administrador General (${activeAdminGenerales.length + 1}/${MAX_ADMIN_GENERALES}).`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'No se pudo promover a Administrador General.',
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* 3 Cajas de Cifras */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 border-l-[5px] border-l-[#00AEEF] rounded-xl p-5">
          <p className="text-xs font-semibold text-[#0C2340]/70">
            Administradores Generales
          </p>
          <p className="font-display font-black text-3xl tabular-nums text-[#0C2340] mt-1.5">
            {activeAdminGenerales.length} / {MAX_ADMIN_GENERALES}
          </p>
          <p className="text-xs text-slate-600 mt-1">
            Cupo provincial operativo activo
          </p>
        </div>

        <div className="bg-white border border-slate-200 border-l-[5px] border-l-[#F8C300] rounded-xl p-5">
          <p className="text-xs font-semibold text-[#0C2340]/70">
            Solicitudes Pendientes
          </p>
          <p className="font-display font-black text-3xl tabular-nums text-[#0C2340] mt-1.5">
            {pendingCount}
          </p>
          <p className="text-xs text-slate-600 mt-1">
            Usuarios esperando habilitación territorial
          </p>
        </div>

        <div className="bg-white border border-slate-200 border-l-[5px] border-l-[#EE007C] rounded-xl p-5">
          <p className="text-xs font-semibold text-[#0C2340]/70">
            Equipos por Departamento / Circuito
          </p>
          <p className="font-display font-black text-3xl tabular-nums text-[#0C2340] mt-1.5">
            {territorialApprovedCount}
          </p>
          <p className="text-xs text-slate-600 mt-1">
            Cuentas activas con acceso compartimentado
          </p>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-xl border-2 text-sm font-medium ${
            feedback.type === 'ok'
              ? 'bg-white border-[#00AEEF] text-[#0C2340]'
              : 'bg-white border-[#EE007C] text-[#EE007C]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Generador de invitaciones por territorio */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-center gap-2.5 mb-4">
          <UserPlus className="w-5 h-5 text-[#EE007C]" />
          <div>
            <h2 className="font-display font-bold text-base text-[#0C2340]">
              Nueva invitación por territorio
            </h2>
            <p className="text-xs text-slate-600">
              Pre-autorizá un correo verificado con su rol, departamento y circuito. Al ingresar con Google o validar el código, se activará automáticamente solo para su jurisdicción.
            </p>
          </div>
        </div>

        <form onSubmit={handleCreateInvitacion} className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-[#0C2340] mb-1">
              Correo autorizado (Gmail / Email)
            </label>
            <input
              type="email"
              required
              value={invEmail}
              onChange={(e) => setInvEmail(e.target.value)}
              placeholder="referente@gmail.com"
              className="w-full h-10 px-3 text-sm bg-white border-2 border-[#00AEEF] rounded-lg focus:outline-none text-[#0C2340]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0C2340] mb-1">
              Rol asignado
            </label>
            <select
              value={invRol}
              onChange={(e) =>
                setInvRol(e.target.value as 'coord_departamento' | 'referente')
              }
              className="w-full h-10 px-3 text-sm font-medium bg-white border-2 border-[#00AEEF] rounded-lg focus:outline-none text-[#0C2340]"
            >
              <option value="referente">Referente de Circuito</option>
              <option value="coord_departamento">Coord. de Departamento</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0C2340] mb-1">
              Departamento
            </label>
            <select
              value={invDepto}
              onChange={(e) => setInvDepto(e.target.value as DepartamentoJujuy)}
              className="w-full h-10 px-3 text-sm font-medium bg-white border-2 border-[#00AEEF] rounded-lg focus:outline-none text-[#0C2340]"
            >
              {DEPARTAMENTOS_JUJUY.map((d) => (
                <option key={d.departamento} value={d.departamento}>
                  {d.departamento} ({d.region})
                </option>
              ))}
            </select>
          </div>

          {invRol === 'referente' ? (
            <div>
              <label className="block text-xs font-semibold text-[#0C2340] mb-1">
                Circuito exclusivo
              </label>
              <select
                required
                value={invCircuitoId}
                onChange={(e) => setInvCircuitoId(e.target.value)}
                className="w-full h-10 px-3 text-sm font-medium bg-white border-2 border-[#00AEEF] rounded-lg focus:outline-none text-[#0C2340]"
              >
                {circuitosPorDeptoInv.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-[#0C2340] mb-1">
                Seccional / Referencia (opcional)
              </label>
              <input
                type="text"
                maxLength={120}
                value={invSeccional}
                onChange={(e) => setInvSeccional(e.target.value)}
                placeholder="Ej. Seccional 1ra - Palpalá"
                className="w-full h-10 px-3 text-sm bg-white border-2 border-[#00AEEF] rounded-lg focus:outline-none text-[#0C2340]"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={creatingInv}
            className="h-10 px-4 bg-[#EE007C] hover:bg-[#d1006d] disabled:opacity-50 text-white font-display font-bold text-xs sm:text-sm rounded-lg transition-colors cursor-pointer"
          >
            {creatingInv ? 'Generando...' : 'Crear invitación'}
          </button>
        </form>
      </div>

      {/* Tabla de usuarios registrados y aprobación manual */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-[#00AEEF]" />
            <h2 className="font-display font-bold text-base text-[#0C2340]">
              Usuarios registrados y control de acceso ({usuarios.length})
            </h2>
          </div>
          {isSuperAdmin && (
            <span className="text-xs font-semibold text-[#0C2340] bg-[#00AEEF]/15 px-3 py-1 rounded-md">
              Super Admin habilitado para gestionar cupo de Admins Generales
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#0C2340] text-white text-xs font-semibold">
                <th className="py-3 px-4">Usuario</th>
                <th className="py-3 px-4">Rol</th>
                <th className="py-3 px-4">Jurisdicción asignada</th>
                <th className="py-3 px-4">Estado</th>
                <th className="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {usuariosOrdenados.map((u) => {
                const isSelf = u.uid === currentUser.uid;
                const isTargetSuper = u.rol === 'super_admin';
                const isTargetAdminGen = u.rol === 'admin_general';
                const canEditTarget =
                  !isTargetSuper &&
                  (!isTargetAdminGen || isSuperAdmin);

                return (
                  <tr key={u.uid} className="hover:bg-[#00AEEF]/5">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#0C2340]">{u.nombre}</p>
                      <p className="text-xs text-slate-500">{u.email}</p>
                    </td>
                    <td className="py-3 px-4">
                      <span className="text-xs font-semibold text-[#0C2340]">
                        {ROL_LABEL[u.rol] ?? u.rol}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700">
                      {u.rol === 'super_admin' || u.rol === 'admin_general' ? (
                        <span className="font-medium text-[#0C2340]">
                          Toda la provincia (16 departamentos)
                        </span>
                      ) : u.departamento ? (
                        <div>
                          <span className="font-semibold text-[#0C2340]">
                            {u.departamento}
                          </span>
                          {u.circuitoId && (
                            <span className="text-slate-500">
                              {' · '}
                              {circuitosMap.get(u.circuitoId)?.nombre ?? u.circuitoId}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400">Sin territorio asignado</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-md ${
                          u.estadoAcceso === 'aprobado'
                            ? 'bg-[#00AEEF]/15 text-[#0C2340]'
                            : u.estadoAcceso === 'pendiente'
                            ? 'bg-[#F8C300]/25 text-[#0C2340]'
                            : 'bg-[#EE007C]/15 text-[#EE007C]'
                        }`}
                      >
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{
                            backgroundColor:
                              u.estadoAcceso === 'aprobado'
                                ? '#00AEEF'
                                : u.estadoAcceso === 'pendiente'
                                ? '#F8C300'
                                : '#EE007C',
                          }}
                        />
                        {ESTADO_LABEL[u.estadoAcceso] ?? 'Pendiente'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        {canEditTarget && !isTargetAdminGen && (
                          <button
                            type="button"
                            onClick={() => openEditUser(u)}
                            className="h-8 px-3 bg-white border-2 border-[#00AEEF] text-[#0C2340] text-xs font-semibold rounded-md hover:bg-[#00AEEF]/10 cursor-pointer"
                          >
                            {u.estadoAcceso === 'pendiente' ? 'Aprobar / Asignar' : 'Editar'}
                          </button>
                        )}
                        {isSuperAdmin && !isTargetSuper && !isTargetAdminGen && (
                          <button
                            type="button"
                            onClick={() => handlePromoverAdmin(u)}
                            className="h-8 px-3 bg-[#0C2340] text-white text-xs font-semibold rounded-md hover:bg-[#091b33] cursor-pointer"
                          >
                            Hacer Admin Gral
                          </button>
                        )}
                        {canEditTarget && !isSelf && u.estadoAcceso !== 'revocado' && (
                          <button
                            type="button"
                            onClick={() => handleQuickRevoke(u)}
                            className="h-8 px-3 bg-white border border-[#EE007C] text-[#EE007C] text-xs font-semibold rounded-md hover:bg-[#EE007C]/10 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <UserX className="w-3.5 h-3.5" />
                            Revocar
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal edición / aprobación de usuario */}
      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0C2340]/70">
          <div className="bg-white border-2 border-[#00AEEF] rounded-xl w-full max-w-md p-6">
            <h3 className="font-display font-bold text-lg text-[#0C2340]">
              Configurar acceso territorial
            </h3>
            <p className="text-xs text-slate-600 mt-1 mb-4">
              {editingUser.nombre} · {editingUser.email}
            </p>

            <form onSubmit={handleSaveUserAccess} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#0C2340] mb-1">
                    Estado
                  </label>
                  <select
                    value={editEstado}
                    onChange={(e) => setEditEstado(e.target.value as EstadoAcceso)}
                    className="w-full h-10 px-3 text-sm bg-white border-2 border-[#00AEEF] rounded-lg"
                  >
                    <option value="aprobado">Aprobado</option>
                    <option value="pendiente">Pendiente</option>
                    <option value="revocado">Revocado</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0C2340] mb-1">
                    Rol
                  </label>
                  <select
                    value={editRol}
                    onChange={(e) =>
                      setEditRol(e.target.value as 'coord_departamento' | 'referente')
                    }
                    className="w-full h-10 px-3 text-sm bg-white border-2 border-[#00AEEF] rounded-lg"
                  >
                    <option value="referente">Referente de Circuito</option>
                    <option value="coord_departamento">Coord. de Departamento</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0C2340] mb-1">
                  Departamento habilitado
                </label>
                <select
                  value={editDepto}
                  onChange={(e) => setEditDepto(e.target.value as DepartamentoJujuy)}
                  className="w-full h-10 px-3 text-sm bg-white border-2 border-[#00AEEF] rounded-lg"
                >
                  {DEPARTAMENTOS_JUJUY.map((d) => (
                    <option key={d.departamento} value={d.departamento}>
                      {d.departamento} ({d.region})
                    </option>
                  ))}
                </select>
              </div>

              {editRol === 'referente' ? (
                <div>
                  <label className="block text-xs font-semibold text-[#0C2340] mb-1">
                    Circuito asignado
                  </label>
                  <select
                    required
                    value={editCircuitoId}
                    onChange={(e) => setEditCircuitoId(e.target.value)}
                    className="w-full h-10 px-3 text-sm bg-white border-2 border-[#00AEEF] rounded-lg"
                  >
                    {circuitosPorDeptoEdit.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombre}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-[#0C2340] mb-1">
                    Seccional / Nota operativa (opcional)
                  </label>
                  <input
                    type="text"
                    value={editSeccional}
                    onChange={(e) => setEditSeccional(e.target.value)}
                    className="w-full h-10 px-3 text-sm bg-white border-2 border-[#00AEEF] rounded-lg"
                  />
                </div>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="h-10 px-4 text-xs font-semibold text-[#0C2340] bg-white border-2 border-[#00AEEF] rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingUser}
                  className="h-10 px-5 bg-[#EE007C] text-white font-display font-bold text-xs rounded-lg hover:bg-[#d1006d] cursor-pointer"
                >
                  {savingUser ? 'Guardando...' : 'Guardar permisos'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Invitaciones emitidas + Bitácora de auditoría */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#EE007C]" />
            <h2 className="font-display font-bold text-base text-[#0C2340]">
              Invitaciones emitidas ({invitaciones.length})
            </h2>
          </div>

          {invitaciones.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">
              Todavía no se emitieron invitaciones.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
              {invitaciones.map((inv) => (
                <div
                  key={inv.id}
                  className="p-4 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0C2340] truncate">
                      {inv.email}
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {ROL_LABEL[inv.rol]} · {inv.departamento}
                      {inv.circuitoId
                        ? ` (${circuitosMap.get(inv.circuitoId)?.nombre ?? inv.circuitoId})`
                        : ''}
                    </p>
                    <div className="flex items-center gap-2 mt-1.5">
                      <span className="font-mono text-xs font-bold text-[#0C2340] bg-[#F4F7FA] px-2 py-0.5 rounded border border-slate-200">
                        {inv.codigo}
                      </span>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                          inv.estado === 'pendiente'
                            ? 'bg-[#F8C300]/25 text-[#0C2340]'
                            : inv.estado === 'usada'
                            ? 'bg-[#00AEEF]/15 text-[#0C2340]'
                            : 'bg-[#EE007C]/15 text-[#EE007C]'
                        }`}
                      >
                        {inv.estado}
                      </span>
                    </div>
                  </div>

                  {inv.estado === 'pendiente' && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCopyCode(inv)}
                        title="Copiar código"
                        className="h-8 px-2.5 bg-white border-2 border-[#00AEEF] text-[#0C2340] text-xs font-semibold rounded-md inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedId === inv.id ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          revocarInvitacion(
                            inv.id,
                            inv.email,
                            inv.departamento,
                            currentUser
                          )
                        }
                        className="h-8 px-2.5 bg-white border border-[#EE007C] text-[#EE007C] text-xs font-semibold rounded-md cursor-pointer"
                      >
                        Revocar
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#00AEEF]" />
            <h2 className="font-display font-bold text-base text-[#0C2340]">
              Bitácora de auditoría inmutable ({auditLogs.length})
            </h2>
          </div>

          {auditLogs.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">
              Los eventos de aprobación, invitación y cambios críticos quedarán registrados acá sin posibilidad de borrado.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
              {auditLogs.map((log) => (
                <div key={log.id} className="p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-display font-bold text-[#0C2340]">
                      {log.accion}
                    </span>
                    <span className="text-[11px] font-mono text-slate-500">
                      {log.createdAt?.toDate
                        ? log.createdAt.toDate().toLocaleString('es-AR')
                        : 'Reciente'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 mt-1">{log.detalle}</p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Actor: {log.actorEmail} ({log.actorRol})
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
