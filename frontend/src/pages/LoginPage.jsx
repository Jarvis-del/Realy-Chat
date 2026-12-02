import { useState } from "react";
import { useAuthStore } from "../store/useAuthStore";
import { Link } from "react-router";
import AuthLayout from "../components/AuthLayout";

function LoginPage() {
  const [formData, setFormData] = useState({ email: "", password: "" });
  const { login, isLoggingIn } = useAuthStore();

  const handleSubmit = (e) => {
    e.preventDefault();
    login(formData);
  };

  return (
    <AuthLayout>
    <div className="w-full max-w-sm">
      <p className="font-display text-2xl text-cream mb-8 md:hidden">Relay</p>

      <div className="bg-surface border border-cream/10 rounded-3xl p-7 shadow-xl shadow-sage/5">
        <h1 className="font-display text-xl text-cream">Sign in</h1>
        <p className="text-cream/60 text-sm mt-1 mb-6">Use the email you registered with.</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="auth-input-label" htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="input"
              placeholder="you@example.com"
            />
          </div>

          <div>
            <label className="auth-input-label" htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              className="input"
              placeholder=""
            />
          </div>

          <button className="auth-btn mt-2" type="submit" disabled={isLoggingIn}>
            {isLoggingIn ? "Please wait…" : "Sign in"}
          </button>
        </form>
      </div>

      <p className="mt-5 text-sm text-cream/60">
        No account? <Link to="/signup" className="auth-link">Create one</Link>
      </p>
    </div>
    </AuthLayout>
  );
}
export default LoginPage;
