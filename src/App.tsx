/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import { AccesosView } from './components/AccesosView';
import { ActionModal } from './components/ActionModal';
import { AccionesView } from './components/AccionesView';
import { CircuitSidePanel } from './components/CircuitSidePanel';
import { DashboardView } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { EscuelasView } from './components/EscuelasView';
import { Header } from './components/Header';
import { JujuyMap } from './components/JujuyMap';
import { LoginView } from './components/LoginView';
import { ReferentesView } from './components/ReferentesView';
import { SeccionalesView } from './components/SeccionalesView';
import { Sidebar } from './components/Sidebar';
import { VoluntariosView } from './components/VoluntariosView';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { useTerritorialData } from './hooks/useTerritorialData';
import type {
  DepartamentoJujuy,
  EscuelaVotacion,
  VistaActiva,
} from './types';

function CivixWorkspace() {
  const {
    user,
    perfil,
    loading,
    isSuperAdmin,
    isCoordDepartamento,
    isCoordinador,
    emailVerificationPending,
    accessPending,
    accessRevoked,
    logout,
  } = useAuth();

  const {
    circuitos,
    escuelas,
    referentes,
    voluntarios,
    acciones,
    metricasPorCircuito,
    loadingData,
    seeding,
    dataError,
    triggerManualSeed,
  } = useTerritorialData(user?.uid, perfil, isCoordinador);

  const [vista, setVista] = useState<VistaActiva>('mapa');
  const [selectedCircuitoId, setSelectedCircuitoId] = useState<string | null>(
    null
  );
  const [departamentoFiltro, setDepartamentoFiltro] = useState<
    'Todos' | DepartamentoJujuy
  >('Dr. Manuel Belgrano');
  const [showEscuelasOnMap, setShowEscuelasOnMap] = useState(false);
  const [focusedEscuelaId, setFocusedEscuelaId] = useState<string | null>(null);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [actionModalOpen, setActionModalOpen] = useState(false);
  const [actionModalCircuitoId, setActionModalCircuitoId] = useState<
    string | null
  >(null);

  const assignedCircuitoId = perfil?.circuitoId ?? null;
  const lockedDepartamento: DepartamentoJujuy | null =
    !isCoordinador && perfil?.departamento ? perfil.departamento : null;

  useEffect(() => {
    if (lockedDepartamento) {
      setDepartamentoFiltro(lockedDepartamento);
    }
  }, [lockedDepartamento]);

  useEffect(() => {
    if (vista === 'accesos' && !isCoordinador) {
      setVista('mapa');
    }
  }, [vista, isCoordinador]);

  const assignedCircuitoName = useMemo(() => {
    if (!assignedCircuitoId) return null;
    return (
      circuitos.find((c) => c.id === assignedCircuitoId)?.nombre ??
      assignedCircuitoId
    );
  }, [circuitos, assignedCircuitoId]);

  const metricasSeleccionadas = useMemo(() => {
    if (!selectedCircuitoId) return null;
    return (
      metricasPorCircuito.find((m) => m.circuito.id === selectedCircuitoId) ??
      null
    );
  }, [metricasPorCircuito, selectedCircuitoId]);

  const voluntariosCircuitoSeleccionado = useMemo(() => {
    if (!selectedCircuitoId) return [];
    return voluntarios.filter((v) => v.circuitoId === selectedCircuitoId);
  }, [voluntarios, selectedCircuitoId]);

  const escuelasCircuitoSeleccionado = useMemo(() => {
    if (!selectedCircuitoId) return [];
    return escuelas.filter((e) => e.circuitoId === selectedCircuitoId);
  }, [escuelas, selectedCircuitoId]);

  const accionesCircuitoSeleccionado = useMemo(() => {
    if (!selectedCircuitoId) return [];
    return acciones
      .filter((a) => a.circuitoId === selectedCircuitoId)
      .sort((a, b) => b.fecha.localeCompare(a.fecha));
  }, [acciones, selectedCircuitoId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F4F7FA] flex items-center justify-center p-6">
        <div className="text-sm font-display font-bold text-[#0C2340]">
          Cargando entorno territorial de Territorio 360...
        </div>
      </div>
    );
  }

  if (
    !user ||
    emailVerificationPending ||
    !perfil ||
    accessPending ||
    accessRevoked
  ) {
    return <LoginView />;
  }

  const canCreateAction =
    circuitos.length > 0 &&
    (isCoordinador ||
      (isCoordDepartamento && Boolean(perfil.departamento)) ||
      Boolean(assignedCircuitoId));

  const openActionModal = (circuitoId?: string | null) => {
    setActionModalCircuitoId(circuitoId ?? selectedCircuitoId ?? null);
    setActionModalOpen(true);
  };

  const handleVerEnMapa = (circuitoId: string) => {
    const circ = circuitos.find((c) => c.id === circuitoId);
    if (!lockedDepartamento && circ?.departamento) {
      setDepartamentoFiltro(circ.departamento);
    }
    setFocusedEscuelaId(null);
    setSelectedCircuitoId(circuitoId);
    setVista('mapa');
  };

  const handleVerDepartamentoEnMapa = (departamento: DepartamentoJujuy) => {
    if (!lockedDepartamento) {
      setDepartamentoFiltro(departamento);
    }
    setFocusedEscuelaId(null);
    setSelectedCircuitoId(null);
    setVista('mapa');
  };

  const handleVerEscuelaEnMapa = (escuela: EscuelaVotacion) => {
    const circ = circuitos.find((c) => c.id === escuela.circuitoId);
    if (!lockedDepartamento) {
      setDepartamentoFiltro(circ?.departamento ?? escuela.departamento);
    }
    setShowEscuelasOnMap(true);
    setFocusedEscuelaId(escuela.id);
    setSelectedCircuitoId(escuela.circuitoId);
    setVista('mapa');
  };

  return (
    <div className="min-h-screen bg-[#F4F7FA] flex">
      <Sidebar
        vista={vista}
        onSelectVista={setVista}
        userName={perfil.nombre}
        userEmail={perfil.email}
        rol={isSuperAdmin ? 'super_admin' : perfil.rol}
        isCoordinador={isCoordinador}
        assignedDepartamento={perfil.departamento ?? null}
        assignedCircuitoName={assignedCircuitoName}
        onLogout={logout}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Header
          vista={vista}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenNewAction={() => openActionModal(null)}
          canCreateAction={canCreateAction}
        />

        <main className="flex-1 p-4 lg:p-6 overflow-y-auto">
          {!isCoordinador &&
            !isCoordDepartamento &&
            !assignedCircuitoId && (
              <div className="mb-5 p-4 bg-white border-2 border-[#00AEEF] rounded-lg text-sm text-[#0C2340]">
                Tu cuenta está aprobada, pero todavía no tiene un circuito asignado. Solicitá la asignación a un Administrador General en{' '}
                <span className="font-semibold">Equipo y Accesos</span>.
              </div>
            )}

          {vista === 'mapa' && (
            <div className="flex flex-col xl:flex-row gap-5 items-start">
              <div className="flex-1 w-full min-w-0">
                <JujuyMap
                  metricas={metricasPorCircuito}
                  escuelas={escuelas}
                  selectedCircuitoId={selectedCircuitoId}
                  onSelectCircuito={(id) => {
                    setFocusedEscuelaId(null);
                    setSelectedCircuitoId(id);
                  }}
                  focusedEscuelaId={focusedEscuelaId}
                  onClearFocusedEscuela={() => setFocusedEscuelaId(null)}
                  departamentoFiltro={departamentoFiltro}
                  onChangeDepartamento={setDepartamentoFiltro}
                  showEscuelas={showEscuelasOnMap}
                  onToggleEscuelas={() => {
                    setFocusedEscuelaId(null);
                    setShowEscuelasOnMap((prev) => !prev);
                  }}
                  loadingData={loadingData}
                  seeding={seeding}
                  dataError={dataError}
                  isCoordinador={isCoordinador}
                  lockedDepartamento={lockedDepartamento}
                  onTriggerSeed={triggerManualSeed}
                />
              </div>

              {metricasSeleccionadas && (
                <CircuitSidePanel
                  metricas={metricasSeleccionadas}
                  voluntarios={voluntariosCircuitoSeleccionado}
                  escuelas={escuelasCircuitoSeleccionado}
                  acciones={accionesCircuitoSeleccionado}
                  onClose={() => setSelectedCircuitoId(null)}
                  onOpenNewAction={(id) => openActionModal(id)}
                  onIrAEscuelas={() => setVista('escuelas')}
                  isCoordinador={isCoordinador || isCoordDepartamento}
                  canEditCircuito={
                    isCoordinador ||
                    isCoordDepartamento ||
                    assignedCircuitoId === metricasSeleccionadas.circuito.id
                  }
                />
              )}
            </div>
          )}

          {vista === 'seccionales' && (
            <SeccionalesView
              metricas={metricasPorCircuito}
              escuelas={escuelas}
              onVerCircuitoEnMapa={handleVerEnMapa}
              onVerDepartamentoEnMapa={handleVerDepartamentoEnMapa}
            />
          )}

          {vista === 'escuelas' && (
            <EscuelasView
              escuelas={escuelas}
              circuitos={circuitos}
              isCoordinador={isCoordinador}
              isSuperAdmin={isSuperAdmin}
              canManageDepartamento={isCoordDepartamento}
              assignedCircuitoId={assignedCircuitoId}
              currentUid={user.uid}
              onVerEscuelaEnMapa={handleVerEscuelaEnMapa}
            />
          )}

          {vista === 'dashboard' && (
            <DashboardView
              metricas={metricasPorCircuito}
              voluntarios={voluntarios}
              acciones={acciones}
              onVerCircuitoEnMapa={handleVerEnMapa}
              onRegistrarAccion={(id) => openActionModal(id)}
              canCreateAction={canCreateAction}
            />
          )}

          {vista === 'referentes' && (
            <ReferentesView
              referentes={referentes}
              circuitos={circuitos}
              isCoordinador={isCoordinador}
              canManageReferentes={isCoordDepartamento}
              currentUid={user.uid}
            />
          )}

          {vista === 'voluntarios' && (
            <VoluntariosView
              voluntarios={voluntarios}
              circuitos={circuitos}
              isCoordinador={isCoordinador}
              canManageDepartamento={isCoordDepartamento}
              assignedCircuitoId={assignedCircuitoId}
              currentUid={user.uid}
            />
          )}

          {vista === 'acciones' && (
            <AccionesView
              acciones={acciones}
              circuitos={circuitos}
              referentes={referentes}
              isCoordinador={isCoordinador || isCoordDepartamento}
              canCreateAction={canCreateAction}
              onOpenNewAction={(id) => openActionModal(id)}
            />
          )}

          {vista === 'accesos' && isCoordinador && (
            <AccesosView
              circuitos={circuitos}
              currentUser={{
                uid: user.uid,
                email: perfil.email,
                rol: isSuperAdmin ? 'super_admin' : perfil.rol,
              }}
              isSuperAdmin={isSuperAdmin}
            />
          )}
        </main>
      </div>

      <ActionModal
        open={actionModalOpen}
        onClose={() => setActionModalOpen(false)}
        circuitos={circuitos}
        referentes={referentes}
        defaultCircuitoId={actionModalCircuitoId}
        currentUid={user.uid}
        isCoordinador={isCoordinador}
        isCoordDepartamento={isCoordDepartamento}
        assignedCircuitoId={assignedCircuitoId}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <CivixWorkspace />
      </AuthProvider>
    </ErrorBoundary>
  );
}
