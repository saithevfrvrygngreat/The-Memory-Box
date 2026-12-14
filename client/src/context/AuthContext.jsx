import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { api, setUnauthorizedHandler } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const navigate = useNavigate();
  const [status, setStatus] = useState('loading'); // loading | unauthenticated | otp | authenticated
  const [sessionInfo, setSessionInfo] = useState(null);
  const [pendingOtp, setPendingOtp] = useState(null);
  const [folders, setFolders] = useState([]);
  const [foldersLoading, setFoldersLoading] = useState(false);
  const [foldersError, setFoldersError] = useState(null);
  const [activeRootFolderId, setActiveRootFolderId] = useState(null);
  const [showWelcomeSplash, setShowWelcomeSplash] = useState(false);
  const [sessionEpoch, setSessionEpoch] = useState(0);

  const expiryTimerRef = useRef(null);

  const clearTimer = useCallback(() => {
    if (expiryTimerRef.current) {
      clearTimeout(expiryTimerRef.current);
      expiryTimerRef.current = null;
    }
  }, []);

  const wipeClientState = useCallback(() => {
    clearTimer();
    setSessionInfo(null);
    setFolders([]);
    setFoldersLoading(false);
    setFoldersError(null);
    setActiveRootFolderId(null);
    setShowWelcomeSplash(false);
    setSessionEpoch((prev) => prev + 1);
    navigate('/', { replace: true });
  }, [clearTimer, navigate]);

  const loadFolders = useCallback(async () => {
    setFoldersLoading(true);
    setFoldersError(null);
    try {
      const data = await api.getFolders();
      setFolders(Array.isArray(data?.folders) ? data.folders : []);
    } catch (err) {
      if (err.status === 401) {
        wipeClientState();
        setPendingOtp(null);
        setStatus('unauthenticated');
      } else {
        setFoldersError(err?.message || 'Could not load memory albums right now.');
      }
    } finally {
      setFoldersLoading(false);
    }
  }, [wipeClientState]);

  const checkSession = useCallback(async () => {
    try {
      const data = await api.getSession();
      if (data?.authenticated && data?.expiresAt) {
        const expiresMs = new Date(data.expiresAt).getTime();
        if (expiresMs > Date.now()) {
          setSessionInfo({ email: data.email, expiresAt: data.expiresAt });
          setPendingOtp(null);
          setStatus('authenticated');
          return true;
        }
      }

      wipeClientState();
      if (data?.pendingChallenge) {
        setPendingOtp(data.pendingChallenge);
        setStatus('otp');
      } else {
        setPendingOtp(null);
        setStatus('unauthenticated');
      }
      return false;
    } catch {
      wipeClientState();
      setPendingOtp(null);
      setStatus('unauthenticated');
      return false;
    }
  }, [wipeClientState]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      wipeClientState();
      setPendingOtp(null);
      setStatus('unauthenticated');
    });
    return () => setUnauthorizedHandler(null);
  }, [wipeClientState]);

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  // Load folder names only after authentication succeeds
  useEffect(() => {
    if (status === 'authenticated') {
      loadFolders();
    }
  }, [status, loadFolders]);

  // Enforce exact session expiry without activity extension
  useEffect(() => {
    clearTimer();
    if (status !== 'authenticated' || !sessionInfo?.expiresAt) {
      return undefined;
    }

    const msLeft = new Date(sessionInfo.expiresAt).getTime() - Date.now();
    if (msLeft <= 0) {
      wipeClientState();
      setPendingOtp(null);
      setStatus('unauthenticated');
      return undefined;
    }

    expiryTimerRef.current = setTimeout(() => {
      api.logout().catch(() => {});
      wipeClientState();
      setPendingOtp(null);
      setStatus('unauthenticated');
    }, msLeft + 250);

    return clearTimer;
  }, [status, sessionInfo, clearTimer, wipeClientState]);

  // Re-check session when the browser tab becomes visible or focused again
  useEffect(() => {
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        checkSession();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
    };
  }, [checkSession]);

  const startOtpStep = useCallback((challengeData) => {
    wipeClientState();
    setPendingOtp(challengeData);
    setStatus('otp');
  }, [wipeClientState]);

  const completeLogin = useCallback((authData) => {
    setPendingOtp(null);
    setSessionInfo({
      email: authData.email,
      expiresAt: authData.expiresAt,
    });
    setShowWelcomeSplash(true);
    setStatus('authenticated');
    navigate('/', { replace: true });
  }, [navigate]);

  const dismissWelcomeSplash = useCallback(() => {
    setShowWelcomeSplash(false);
  }, []);

  const backToCredentials = useCallback(() => {
    setPendingOtp(null);
    setStatus('unauthenticated');
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // Ignore network errors during logout; always wipe client state
    }
    wipeClientState();
    setPendingOtp(null);
    setStatus('unauthenticated');
  }, [wipeClientState]);

  return (
    <AuthContext.Provider
      value={{
        status,
        sessionInfo,
        pendingOtp,
        setPendingOtp,
        folders,
        foldersLoading,
        foldersError,
        retryFolders: loadFolders,
        activeRootFolderId,
        setActiveRootFolderId,
        showWelcomeSplash,
        dismissWelcomeSplash,
        sessionEpoch,
        startOtpStep,
        completeLogin,
        backToCredentials,
        logout,
        checkSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
