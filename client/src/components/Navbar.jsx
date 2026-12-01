import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

function Navbar() {
  const { user } = useAuth();
  const homePath = user ? (user.role === "admin" ? "/admin" : "/dashboard") : "/";

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <Link className="brand" to={homePath} aria-label="QueueLess home">
          <span className="brand-mark" aria-hidden="true">Q</span>
          <span>QueueLess</span>
        </Link>
        <p className="topbar-tagline">Your Time Matters. Your Queue, Simplified.</p>
        {!user && (
          <nav className="topbar-links" aria-label="Account navigation">
            <Link to="/login">Log in</Link>
            <Link className="button button-small" to="/register">Get started</Link>
          </nav>
        )}
      </div>
    </header>
  );
}

export default Navbar;
