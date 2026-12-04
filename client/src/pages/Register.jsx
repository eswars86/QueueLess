import { useRef, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import FormInput from "../components/FormInput.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { register } from "../services/authService.js";

function Register() {
  const { status, user, retryAuthentication } = useAuth();
  const navigate = useNavigate();
  const formRef = useRef(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (status === "loading") {
    return <div className="page-loading" role="status">Checking your session...</div>;
  }
  if (status === "error") {
    return <div className="page-loading error-panel" role="alert"><p>Unable to verify your session.</p><button className="button" type="button" onClick={retryAuthentication}>Retry</button></div>;
  }
  if (user) {
    return <Navigate to={["admin", "staff"].includes(user.role) ? "/admin" : "/"} replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (name.trim().length < 2) {
      setError("Enter your full name (at least 2 characters).");
      return;
    }
    if (password.length < 8) {
      setError("Your password must be at least 8 characters.");
      return;
    }
    if (new TextEncoder().encode(password).length > 72) {
      setError("Your password must be no more than 72 bytes.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Your passwords do not match.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await register({ name: name.trim(), email: email.trim(), password });
      setSuccess(response.message || "Your account has been created. Please log in.");
      window.setTimeout(() => navigate("/login", { replace: true }), 1200);
    } catch (submitError) {
      setError(submitError.message || "Unable to create your account. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="auth-page register-page">
      <div className="auth-aside">
        <span className="eyebrow">Less waiting starts here</span>
        <h1>Make room for<br /><span>what matters.</span></h1>
        <p>Create your QueueLess account and get ready for a simpler queue experience.</p>
        <div className="aside-note"><span className="status-dot" /> Your next step, made simpler.</div>
      </div>
      <div className="auth-card">
        <div className="auth-heading">
          <span className="eyebrow">Get started</span>
          <h2>Create your account</h2>
          <p>It only takes a moment to join QueueLess.</p>
        </div>
        <form ref={formRef} className="auth-form" onSubmit={handleSubmit}>
          <FormInput
            id="name"
            label="Full name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="name"
            placeholder="Your name"
            minLength={2}
            maxLength={100}
          />
          <FormInput
            id="email"
            label="Email address"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            placeholder="you@example.com"
            maxLength={254}
          />
          <FormInput
            id="password"
            label="Password"
            type={showPassword ? "text" : "password"}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="new-password"
            placeholder="At least 8 characters"
            minLength={8}
            trailing={
              <button
                className="input-action"
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            }
          />
          <FormInput
            id="confirmPassword"
            label="Confirm password"
            type={showPassword ? "text" : "password"}
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            autoComplete="new-password"
            placeholder="Re-enter your password"
            minLength={8}
          />
          {error && <div className="form-message form-error" role="alert"><span>{error}</span><button type="button" className="form-retry" onClick={() => formRef.current?.requestSubmit()}>Retry</button></div>}
          {success && <p className="form-message form-success" role="status">{success}</p>}
          <button className="button auth-submit" type="submit" disabled={isSubmitting}>
            {isSubmitting ? <><span className="spinner" /> Creating account...</> : "Create account"}
          </button>
        </form>
        <p className="auth-switch">Already have an account? <Link to="/login">Log in</Link></p>
      </div>
    </section>
  );
}

export default Register;
