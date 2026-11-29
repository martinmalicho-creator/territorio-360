import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth, BOOTSTRAPPED_ADMIN_EMAIL, googleProvider } from '../services/firebase';
import {
  claimInvitationByCode,
  ensureUserProfile,
  isProvincialAdminRole,
} from '../services/firestoreService';
import type { UsuarioPerfil } from '../types';

interface AuthContextValue {
  user: User | null;
  perfil: UsuarioPerfil | null;
  loading: boolean;
  isSuperAdmin: boolean;
  isAdminGeneral: boolean;
  isCoordDepartamento: boolean;
  isCoordinador: boolean;
  emailVerificationPending: boolean;
  accessPending: boolean;
  accessRevoked: boolean;
  authError: string | null;
  emailProviderDisabled: boolean;
  clearAuthError: () => void;
  loginWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (nombre: string, email: string, password: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  claimCode: (codigo: string) => Promise<void>;
  refreshProfile: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function mapFirebaseAuthError(err: unknown): { message: string; providerDisabled: boolean } {
  const code = (err as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/operation-not-allowed':
      return {
        message:
          'El proveedor Email/Contraseña no está habilitado todavía en Firebase Console. Podés activarlo en Authentication → Sign-in method o ingresar inmediatamente con Google.',
        providerDisabled: true,
      };
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return { message: 'Correo o contraseña incorrectos.', providerDisabled: false };
    case 'auth/email-already-in-use':
      return { message: 'Ya existe una cuenta registrada con ese correo.', providerDisabled: false };
    case 'auth/weak-password':
      return { message: 'La contraseña debe tener al menos 10 caracteres.', providerDisabled: false };
    case 'auth/popup-closed-by-user':
      return { message: 'Se cerró la ventana de inicio de sesión antes de completar.', providerDisabled: false };
    case 'auth/too-many-requests':
      return { message: 'Demasiados intentos. Esperá unos minutos antes de reintentar.', providerDisabled: false };
    default:
      return {
        message: err instanceof Error ? err.message : 'Error de autenticación.',
        providerDisabled: false,
      };
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [perfil, setPerfil] = useState<UsuarioPerfil | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [emailProviderDisabled, setEmailProviderDisabled] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (!firebaseUser) {
        setPerfil(null);
        setLoading(false);
        return;
      }

      if (!firebaseUser.emailVerified) {
        setPerfil(null);
        setLoading(false);
        return;
      }

      try {
        const userPerfil = await ensureUserProfile(firebaseUser);
        setPerfil(userPerfil);
      } catch (err) {
        console.error('Error cargando perfil de usuario:', err);
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
    setEmailProviderDisabled(false);
  }, []);

  const loginWithGoogle = useCallback(async () => {
    setAuthError(null);
    setEmailProviderDisabled(false);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const mapped = mapFirebaseAuthError(err);
      setAuthError(mapped.message);
      setEmailProviderDisabled(mapped.providerDisabled);
    }
  }, []);

  const loginWithEmail = useCallback(async (email: string, password: string) => {
    setAuthError(null);
    setEmailProviderDisabled(false);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      const mapped = mapFirebaseAuthError(err);
      setAuthError(mapped.message);
      setEmailProviderDisabled(mapped.providerDisabled);
    }
  }, []);

  const registerWithEmail = useCallback(
    async (nombre: string, email: string, password: string) => {
      setAuthError(null);
      setEmailProviderDisabled(false);
      if (password.length < 10) {
        setAuthError('Por seguridad, la contraseña debe tener al menos 10 caracteres.');
        return;
      }
      try {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (nombre.trim()) {
          await updateProfile(cred.user, { displayName: nombre.trim() });
        }
        await sendEmailVerification(cred.user);
      } catch (err) {
        const mapped = mapFirebaseAuthError(err);
        setAuthError(mapped.message);
        setEmailProviderDisabled(mapped.providerDisabled);
      }
    },
    []
  );

  const resendVerificationEmail = useCallback(async () => {
    if (auth.currentUser) {
      await sendEmailVerification(auth.currentUser);
    }
  }, []);

  const claimCode = useCallback(async (codigo: string) => {
    if (!auth.currentUser) return;
    const updated = await claimInvitationByCode(auth.currentUser, codigo);
    setPerfil(updated);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    if (auth.currentUser.emailVerified) {
      const refreshed = await ensureUserProfile(auth.currentUser);
      setPerfil(refreshed);
    }
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
    setPerfil(null);
  }, []);

  const isBootstrappedAdmin =
    Boolean(user?.emailVerified) &&
    user?.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

  const isSuperAdmin = Boolean(isBootstrappedAdmin || perfil?.rol === 'super_admin');
  const isAdminGeneral = Boolean(isSuperAdmin || isProvincialAdminRole(perfil?.rol));
  const isCoordDepartamento = Boolean(
    perfil?.estadoAcceso === 'aprobado' && perfil?.rol === 'coord_departamento'
  );
  const emailVerificationPending = Boolean(user && !user.emailVerified);
  const accessRevoked = Boolean(
    user && user.emailVerified && perfil && !isSuperAdmin && perfil.estadoAcceso === 'revocado'
  );
  const accessPending = Boolean(
    user && user.emailVerified && perfil && !isSuperAdmin && perfil.estadoAcceso === 'pendiente'
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        perfil,
        loading,
        isSuperAdmin,
        isAdminGeneral,
        isCoordDepartamento,
        isCoordinador: isAdminGeneral,
        emailVerificationPending,
        accessPending,
        accessRevoked,
        authError,
        emailProviderDisabled,
        clearAuthError,
        loginWithGoogle,
        loginWithEmail,
        registerWithEmail,
        resendVerificationEmail,
        claimCode,
        refreshProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe utilizarse dentro de AuthProvider.');
  }
  return ctx;
}
