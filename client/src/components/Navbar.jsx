import { ArrowUpRight, Clock3, Menu, ShieldCheck, X } from "lucide-react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";

function Navbar() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link className="site-brand" to="/" aria-label="QueueLess home">
          <span className="brand-mark" aria-hidden="true"><Clock3 size={19} /></span>
          <span>QueueLess<small>SMART QUEUE</small></span>
        </Link>
        <button type="button" className="mobile-menu-toggle" onClick={() => setMenuOpen((open) => !open)} aria-label={menuOpen ? "Close navigation" : "Open navigation"} aria-expanded={menuOpen}>
          {menuOpen ? <X size={21} /> : <Menu size={21} />}
        </button>
        <nav className={`site-nav ${menuOpen ? "site-nav-open" : ""}`} aria-label="Main navigation">
          {!user ? (
            <div className="nav-account-links">
              <NavLink className="button button-admin-nav" to="/admin/login" onClick={() => setMenuOpen(false)}><ShieldCheck size={15} /> Admin Login</NavLink>
              <Link className="button button-nav button-nav-outline" to="/register" onClick={() => setMenuOpen(false)}>Sign Up</Link>
              <Link className="button button-nav" to="/login" onClick={() => setMenuOpen(false)}>Login <ArrowUpRight size={15} /></Link>
            </div>
          ) : (
            <>
              <NavLink to="/" end onClick={() => setMenuOpen(false)}>Customer view</NavLink>
              {["admin", "staff"].includes(user.role) && <NavLink to="/admin" onClick={() => setMenuOpen(false)}>Staff counter</NavLink>}
              <span className="nav-user-pill">{user.name.split(" ")[0]} <small>{user.role}</small></span>
              <button
                type="button"
                className="nav-signout"
                onClick={() => {
                  signOut();
                  setMenuOpen(false);
                  navigate("/");
                }}
              >
                Log out
              </button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

export default Navbar;
