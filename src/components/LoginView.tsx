import { useState, type FormEvent } from 'react';
import {
  Clock,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

export function LoginView() {
  const {
    loginWithGoogle,
    loginWithEmail,
    registerWithEmail,
    emailVerificationPending,
    accessPending,
    accessRevoked,
    resendVerificationEmail,
    claimCode,
    refreshProfile,
    logout,
    authError,
    emailProviderDisabled,
    clearAuthError,
    user,
    perfil,
  } = useAuth();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [codeMessage, setCodeMessage] = useState<string | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resentMessage, setResentMessage] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await loginWithEmail(email, password);
      } else {
        await registerWithEmail(nombre, email, password);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleClaimCode = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setCodeError(null);
    setCodeMessage(null);
    try {
      await claimCode(inviteCode);
      setCodeMessage('Invitación validada. Ingresando a Territorio 360...');
    } catch (err) {
      setCodeError(
        err instanceof Error ? err.message : 'No se pudo validar el código de invitación.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (emailVerificationPending && user) {
    return (
      <div className="min-h-screen bg-[#F4F7FA] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border-2 border-[#00AEEF] rounded-xl p-8">
          <div className="w-11 h-11 rounded-lg bg-[#0C2340] text-white flex items-center justify-center mb-5">
            <Mail className="w-5 h-5 text-[#00AEEF]" />
          </div>
          <h1 className="font-display font-bold text-xl text-[#0C2340] mb-2">
            Verificá tu correo electrónico
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed mb-5">
            Enviamos un enlace de confirmación a{' '}
            <span className="font-semibold text-[#0C2340]">{user.email}</span>.
            Confirmá tu cuenta y luego presioná el botón inferior para validar tu acceso.
          </p>
          {resentMessage && (
            <p className="text-xs font-medium text-emerald-700 mb-4">
              Se reenvió el correo de verificación. Revisá tu bandeja de entrada.
            </p>
          )}
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={refreshProfile}
              className="w-full h-10 px-4 bg-[#EE007C] text-white font-display font-bold text-sm rounded-lg hover:bg-[#d1006d] transition-colors cursor-pointer"
            >
              Ya verifiqué mi correo
            </button>
            <button
              type="button"
              onClick={async () => {
                await resendVerificationEmail();
                setResentMessage(true);
              }}
              className="w-full h-10 px-4 bg-white border-2 border-[#00AEEF] text-[#0C2340] text-sm font-semibold rounded-lg hover:bg-[#00AEEF]/10 transition-colors cursor-pointer"
            >
              Reenviar enlace de verificación
            </button>
            <button
              type="button"
              onClick={logout}
              className="w-full py-2 px-4 text-slate-500 text-xs font-medium hover:text-[#0C2340] transition-colors cursor-pointer"
            >
              Usar otra cuenta
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (accessRevoked && user) {
    return (
      <div className="min-h-screen bg-[#F4F7FA] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border-2 border-[#EE007C] rounded-xl p-8">
          <div className="w-11 h-11 rounded-lg bg-[#EE007C] text-white flex items-center justify-center mb-5">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <h1 className="font-display font-bold text-xl text-[#0C2340] mb-2">
            Acceso deshabilitado
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed mb-5">
            Tu cuenta (<span className="font-semibold text-[#0C2340]">{user.email}</span>) fue
            revocada o suspendida por la Administración General de Territorio 360.
            Comunicate con la coordinación provincial si creés que se trata de un error.
          </p>
          <button
            type="button"
            onClick={logout}
            className="w-full h-10 px-4 bg-[#0C2340] text-white font-display font-bold text-sm rounded-lg hover:bg-[#091b33] transition-colors cursor-pointer"
          >
            Cerrar sesión
          </button>
        </div>
      </div>
    );
  }

  if (accessPending && user && perfil) {
    return (
      <div className="min-h-screen bg-[#F4F7FA] flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white border-2 border-[#00AEEF] rounded-xl p-8">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-11 h-11 rounded-lg bg-[#0C2340] text-[#F8C300] flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#00AEEF]">
                Territorio 360 · Seguridad Territorial
              </p>
              <h1 className="font-display font-bold text-xl text-[#0C2340]">
                Acceso pendiente de aprobación
              </h1>
            </div>
          </div>

          <div className="p-4 bg-[#F4F7FA] border-l-[5px] border-l-[#F8C300] rounded-lg mb-6 space-y-1">
            <p className="text-sm font-semibold text-[#0C2340]">{perfil.nombre}</p>
            <p className="text-xs text-slate-600">{perfil.email}</p>
            <p className="text-xs text-slate-600 pt-1">
              Por seguridad electoral, ningún usuario ve mapas, contactos ni escuelas hasta recibir
              una invitación o ser aprobado por un Administrador General.
            </p>
          </div>

          <form onSubmit={handleClaimCode} className="space-y-3 pb-6 border-b border-slate-200">
            <label className="block text-xs font-semibold text-[#0C2340]">
              ¿Tenés un código de invitación para tu correo?
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <KeyRound className="w-4 h-4 text-[#0C2340]/50 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                  placeholder="Ej. JUX-ABCD-1234"
                  className="w-full h-10 pl-9 pr-3 text-sm font-mono uppercase bg-white border-2 border-[#00AEEF] rounded-lg focus:outline-none text-[#0C2340]"
                />
              </div>
              <button
                type="submit"
                disabled={submitting || !inviteCode.trim()}
                className="h-10 px-5 bg-[#EE007C] hover:bg-[#d1006d] disabled:opacity-50 text-white font-display font-bold text-xs rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                {submitting ? 'Validando...' : 'Activar código'}
              </button>
            </div>
            {codeError && (
              <p className="text-xs text-[#EE007C] font-medium">{codeError}</p>
            )}
            {codeMessage && (
              <p className="text-xs text-[#0C2340] font-semibold">{codeMessage}</p>
            )}
          </form>

          <div className="pt-5 flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={refreshProfile}
              className="flex-1 h-10 px-4 bg-white border-2 border-[#00AEEF] text-[#0C2340] text-xs font-semibold rounded-lg hover:bg-[#00AEEF]/10 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Verificar si ya fui aprobado
            </button>
            <button
              type="button"
              onClick={logout}
              className="h-10 px-4 bg-[#0C2340] text-white text-xs font-display font-bold rounded-lg hover:bg-[#091b33] transition-colors cursor-pointer"
            >
              Cerrar sesión
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F7FA] grid lg:grid-cols-12">
      {/* Panel institucional izquierdo */}
      <div className="lg:col-span-6 bg-[#0C2340] text-white p-8 lg:p-14 flex flex-col justify-between">
        <div>
          <div className="mb-12">
            <span className="font-display font-bold text-lg tracking-tight text-white">
              Territorio 360
            </span>
          </div>

          <h1 className="font-display font-black text-3xl lg:text-4xl tracking-tight leading-tight text-white max-w-lg mb-5">
            Gestión territorial electoral con acceso compartimentado
          </h1>
          <p className="text-white/80 text-base leading-relaxed max-w-lg">
            Cada coordinador departamental y referente de circuito opera únicamente dentro
            de su jurisdicción autorizada mediante invitación verificada o aprobación provincial.
          </p>
        </div>

        <div className="mt-12 pt-8 border-t border-white/15 grid grid-cols-3 gap-6">
          <div>
            <p className="font-display font-black text-3xl tabular-nums text-[#00AEEF]">
              40
            </p>
            <p className="text-xs text-white/75 mt-1">
              Circuitos provinciales
            </p>
          </div>
          <div>
            <p className="font-display font-black text-3xl tabular-nums text-[#F8C300]">
              16
            </p>
            <p className="text-xs text-white/75 mt-1">
              Departamentos
            </p>
          </div>
          <div>
            <p className="font-display font-black text-3xl tabular-nums text-[#EE007C]">
              43
            </p>
            <p className="text-xs text-white/75 mt-1">
              Escuelas de votación
            </p>
          </div>
        </div>
      </div>

      {/* Formulario de acceso derecho */}
      <div className="lg:col-span-6 flex items-center justify-center p-6 lg:p-14">
        <div className="max-w-md w-full bg-white border-2 border-[#00AEEF] rounded-xl p-8">
          <div className="mb-6">
            <h2 className="font-display font-bold text-xl text-[#0C2340]">
              {mode === 'login' ? 'Ingreso al centro territorial' : 'Solicitar acceso territorial'}
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Ingresá con Google (recomendado) o con correo verificado. Si recibiste una invitación, tu rol se activará automáticamente.
            </p>
          </div>

          {/* Botón Google Sign-In */}
          <button
            type="button"
            onClick={loginWithGoogle}
            className="w-full h-11 px-4 bg-[#0C2340] text-white font-display font-bold text-sm rounded-lg hover:bg-[#091b33] transition-colors flex items-center justify-center gap-2.5 cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4 text-[#00AEEF]" />
            Continuar con Google
          </button>

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-white px-3 text-slate-400">
                o ingresar con correo y contraseña
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg mb-5">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                clearAuthError();
              }}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-slate-900'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                clearAuthError();
              }}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                mode === 'register'
                  ? 'bg-white text-slate-900'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Registrarme
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Nombre y apellido
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={120}
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    placeholder="Ej. Carlos Choque"
                    className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00AEEF] focus:border-[#00AEEF]"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Correo electrónico
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nombre@campanajujuy.org"
                  className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00AEEF] focus:border-[#00AEEF]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Contraseña
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  minLength={mode === 'register' ? 10 : 6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    mode === 'register' ? 'Mínimo 10 caracteres' : 'Tu contraseña'
                  }
                  className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00AEEF] focus:border-[#00AEEF]"
                />
              </div>
            </div>

            {authError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 leading-relaxed">
                <p className="font-medium">{authError}</p>
                {emailProviderDisabled && (
                  <p className="mt-1.5 text-red-700">
                    Para habilitar Email/Contraseña: abrí Firebase Console → Authentication → Sign-in method → Correo electrónico/contraseña → Habilitar.
                  </p>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-10 px-4 bg-[#EE007C] text-white font-display font-bold text-sm rounded-lg hover:bg-[#d1006d] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {submitting
                ? 'Procesando...'
                : mode === 'login'
                ? 'Ingresar con correo'
                : 'Crear cuenta y verificar correo'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
