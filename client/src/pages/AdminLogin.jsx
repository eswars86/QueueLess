import { useRef, useState } from "react";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

function AdminLogin() {
  const { signIn, signOut, status: authStatus, user } = useAuth();
  const navigate = useNavigate();
  const formRef = useRef(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (authStatus === "loading") {
    return <div className="page-loading" role="status">Checking your session...</div>;
  }
  if (user && ["admin", "staff"].includes(user.role)) {
    return <Navigate to="/admin" replace />;
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const signedInUser = await signIn({ email: email.trim(), password });
      if (!["admin", "staff"].includes(signedInUser.role)) {
        signOut();
        setError("This portal is for authorized staff and admin accounts.");
        return;
      }
      navigate("/admin", { replace: true });
    } catch (loginError) {
      setError(loginError.message || "Unable to sign in. Check your credentials and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="staff-page admin-login-page">
      <section className="staff-auth-card admin-login-card">
        <Link className="back-link" to="/"><ArrowLeft size={15} /> Back to QueueLess</Link>
        <span className="admin-login-icon"><ShieldCheck size={23} /></span>
        <span className="eyebrow">Staff & admin portal</span>
        <h1>Sign in to your counter</h1>
        <p>Use your server-issued staff or admin account to access live MongoDB queue operations.</p>
        <form ref={formRef} className="admin-login-form" onSubmit={handleSubmit}>
          <label className="form-field">
            <span>Email address</span>
            <input required type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@organization.com" />
          </label>
          <label className="form-field">
            <span>Password</span>
            <input required type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Your password" />
          </label>
          {error && <div className="form-message form-error" role="alert"><span>{error}</span><button type="button" className="form-retry" onClick={() => formRef.current?.requestSubmit()}>Retry</button></div>}
          <button type="submit" className="button button-primary admin-login-submit" disabled={submitting}>
            {submitting ? "Signing in..." : "Sign in"}
          </button>
        </form>
        <div className="admin-auth-note"><ShieldCheck size={16} /><span>Staff accounts are provisioned by an authenticated admin. Admin accounts are created through the protected development setup.</span></div>
      </section>
    </div>
  );
}

export default AdminLogin;
