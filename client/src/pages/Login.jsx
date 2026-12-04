import { useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import FormInput from "../components/FormInput.jsx";
import { useAuth } from "../context/AuthContext.jsx";

function Login() {
  const { signIn, status, user, retryAuthentication } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const formRef = useRef(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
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
    setIsSubmitting(true);
    try {
      const signedInUser = await signIn({ email: email.trim(), password });
      const dashboard = ["admin", "staff"].includes(signedInUser.role) ? "/admin" : "/";
      const requestedPath = location.state?.from;
      if (signedInUser.role === "user" && location.state?.bookingCenterId) {
        navigate("/", {
          replace: true,
          state: {
            bookingCenterId: location.state.bookingCenterId,
          },
        });
      } else {
        navigate(
          requestedPath === dashboard ? requestedPath : dashboard,
          { replace: true }
        );
      }
    } catch (submitError) {
      setError(submitError.message || "Unable to log in. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="auth-page">
      <div className="auth-aside">
        <span className="eyebrow">A better way to wait</span>
        <h1>Your time matters.<br /><span>Your queue, simplified.</span></h1>
        <p>Sign in to get a clearer view of your QueueLess experience.</p>
        <div className="aside-note"><span className="status-dot" /> Simple. Thoughtful. QueueLess.</div>
      </div>
      <div className="auth-card">
        <div className="auth-heading">
          <span className="eyebrow">Welcome back</span>
          <h2>Log in to QueueLess</h2>
          <p>Enter your account details to continue.</p>
        </div>
        <form ref={formRef} className="auth-form" onSubmit={handleSubmit}>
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
            autoComplete="current-password"
            placeholder="Enter your password"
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
          {error && <div className="form-message form-error" role="alert"><span>{error}</span><button type="button" className="form-retry" onClick={() => formRef.current?.requestSubmit()}>Retry</button></div>}
          <button className="button auth-submit" type="submit" disabled={isSubmitting}>
            {isSubmitting ? <><span className="spinner" /> Logging in...</> : "Log in"}
          </button>
        </form>
        <p className="auth-switch">New to QueueLess? <Link to="/register">Create an account</Link></p>
      </div>
    </section>
  );
}

export default Login;
