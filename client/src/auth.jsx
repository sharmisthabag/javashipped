import { createContext, useContext, useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { getMe, loginStaff, tokenStore, LOGOUT_EVENT } from "./api.js";

// Shares "who is logged in" with every component.
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [staff, setStaff] = useState(null);
  // While a saved token is being checked with the backend we don't know yet.
  const [checking, setChecking] = useState(() => !!tokenStore.get());

  useEffect(() => {
    if (tokenStore.get()) {
      getMe()
        .then((res) => setStaff(res.staff))
        .catch(() => tokenStore.clear())
        .finally(() => setChecking(false));
    }
    // api.js fires this when the backend rejects the token (expired / invalid).
    const onLogout = () => setStaff(null);
    window.addEventListener(LOGOUT_EVENT, onLogout);
    return () => window.removeEventListener(LOGOUT_EVENT, onLogout);
  }, []);

  async function login(email, password) {
    const res = await loginStaff(email, password);
    tokenStore.set(res.token);
    setStaff(res.staff);
    return res.staff;
  }

  function logout() {
    tokenStore.clear();
    setStaff(null);
  }

  return <AuthContext.Provider value={{ staff, checking, login, logout }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

// Wrap a page with this to make it staff-only. Everyone else is sent to the login page.
export function ProtectedRoute({ children }) {
  const { staff, checking } = useAuth();
  const location = useLocation();

  if (checking) {
    return <div className="container narrow"><p className="muted">Checking your login...</p></div>;
  }
  if (!staff) {
    return <Navigate to="/login" replace state={{ from: location.pathname, message: "Please log in to open the Kitchen page." }} />;
  }
  return children;
}
