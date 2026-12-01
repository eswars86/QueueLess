import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

function ProtectedRoute({ children, role }) {
  const { status, user, retryAuthentication } = useAuth();
  const location = useLocation();

  if (status === "loading") {
    return <div className="page-loading" role="status">Verifying your session...</div>;
  }

  if (status === "error") {
    return (
      <section className="page-loading error-panel" role="alert">
        <p>We couldn&apos;t reach the authentication service to verify your session.</p>
        <button className="button" type="button" onClick={retryAuthentication}>Try again</button>
      </section>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (role && user.role !== role) {
    return <Navigate to={user.role === "admin" ? "/admin" : "/dashboard"} replace />;
  }

  return children;
}

export default ProtectedRoute;
