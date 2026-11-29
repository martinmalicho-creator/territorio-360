import { Menu, Plus } from 'lucide-react';
import type { VistaActiva } from '../types';

interface HeaderProps {
  vista: VistaActiva;
  onOpenMobileMenu: () => void;
  onOpenNewAction: () => void;
  canCreateAction: boolean;
}

const TITULOS_VISTA: Record<VistaActiva, string> = {
  mapa: 'Mapa Territorial de Circuitos',
  seccionales: 'Departamentos y División de Seccionales',
  escuelas: 'Escuelas de Votación y Mesas',
  dashboard: 'Dashboard de Decisiones Estratégicas',
  referentes: 'Gestión de Referentes',
  voluntarios: 'Gestión de Voluntarios',
  acciones: 'Registro de Acciones Territoriales',
  accesos: 'Equipo, Invitaciones y Seguridad',
};

export function Header({
  vista,
  onOpenMobileMenu,
  onOpenNewAction,
  canCreateAction,
}: HeaderProps) {
  return (
    <header className="h-16 bg-white border-b border-slate-200 px-4 lg:px-8 flex items-center justify-between gap-6 shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Abrir navegación"
          className="lg:hidden p-2 -ml-2 text-[#0C2340] hover:bg-[#00AEEF]/10 rounded-lg cursor-pointer"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2.5 text-sm min-w-0">
          <span className="font-display font-bold text-[#0C2340] whitespace-nowrap shrink-0">
            Territorio 360
          </span>
          <span className="text-slate-300" aria-hidden="true">
            /
          </span>
          <h1 className="font-display font-bold text-[#0C2340] text-sm sm:text-base truncate">
            {TITULOS_VISTA[vista]}
          </h1>
        </div>
      </div>

      {canCreateAction && (
        <button
          type="button"
          onClick={onOpenNewAction}
          className="inline-flex items-center gap-2 h-10 px-5 bg-[#EE007C] hover:bg-[#d1006d] text-white font-display font-bold text-xs sm:text-sm rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          Registrar acción
        </button>
      )}
    </header>
  );
}
