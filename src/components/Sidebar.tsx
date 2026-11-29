import {
  BarChart3,
  Building2,
  ClipboardList,
  GraduationCap,
  LogOut,
  Map,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type { RolUsuario, VistaActiva } from '../types';

interface SidebarProps {
  vista: VistaActiva;
  onSelectVista: (v: VistaActiva) => void;
  userName: string;
  userEmail: string;
  rol: RolUsuario;
  isCoordinador: boolean;
  assignedDepartamento: string | null;
  assignedCircuitoName: string | null;
  onLogout: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: {
  id: VistaActiva;
  label: string;
  icon: typeof Map;
  adminOnly?: boolean;
}[] = [
  { id: 'mapa', label: 'Mapa Territorial', icon: Map },
  { id: 'seccionales', label: 'Dptos. y Seccionales', icon: Building2 },
  { id: 'escuelas', label: 'Escuelas de Votación', icon: GraduationCap },
  { id: 'dashboard', label: 'Dashboard Estratégico', icon: BarChart3 },
  { id: 'referentes', label: 'Referentes', icon: UserCheck },
  { id: 'voluntarios', label: 'Voluntarios', icon: Users },
  { id: 'acciones', label: 'Acciones de Campo', icon: ClipboardList },
  { id: 'accesos', label: 'Equipo y Accesos', icon: ShieldCheck, adminOnly: true },
];

export function Sidebar({
  vista,
  onSelectVista,
  userName,
  userEmail,
  rol,
  isCoordinador,
  assignedDepartamento,
  assignedCircuitoName,
  onLogout,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const visibleItems = NAV_ITEMS.filter(
    (item) => !item.adminOnly || isCoordinador
  );

  const roleSummary =
    rol === 'super_admin'
      ? 'Super Administrador · Acceso total'
      : isCoordinador
      ? 'Administrador General · Acceso total'
      : rol === 'coord_departamento'
      ? `Coord. Dpto. · ${assignedDepartamento ?? 'Sin asignar'}`
      : assignedCircuitoName
      ? `Referente · ${assignedCircuitoName}`
      : 'Referente · Sin circuito asignado';

  const navContent = (
    <div className="flex flex-col h-full bg-[#0C2340] text-white w-64 shrink-0">
      <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
        <span className="font-display font-bold text-base tracking-tight text-white whitespace-nowrap truncate">
          Territorio 360
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Cerrar menú"
          className="lg:hidden p-1.5 text-white/70 hover:text-white rounded-md cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 py-5 space-y-1 overflow-y-auto">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const active = vista === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectVista(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center gap-3 pr-4 h-11 text-sm transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'pl-4 border-l-4 border-[#EE007C] bg-[#00AEEF]/15 text-white font-semibold'
                  : 'pl-5 text-white/80 hover:bg-[#00AEEF]/10 hover:text-white font-medium'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/10 space-y-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-white truncate">{userName}</p>
          <p className="text-xs text-white/70 truncate mt-0.5">{userEmail}</p>
          <p className="text-xs text-[#00AEEF] font-medium mt-1.5 truncate">
            {roleSummary}
          </p>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="w-full h-10 px-3 flex items-center justify-center gap-2 text-xs font-medium text-white bg-white/10 hover:bg-white/15 border border-white/20 rounded-lg transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Cerrar sesión
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:flex h-screen sticky top-0">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#0C2340]/70"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 flex h-full">{navContent}</div>
        </div>
      )}
    </>
  );
}
