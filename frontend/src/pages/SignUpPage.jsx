import { useState } from "react";
import { useAuthStore } from "../store/useAuthStore";
import { Link } from "react-router";
import AuthLayout from "../components/AuthLayout";

function SignUpPage() {
  const [formData, setFormData] = useState({ fullName: "", email: "", password: "" });
  const { signup, isSigningUp } = useAuthStore();

  const handleSubmit = (e) => {
    e.preventDefault();
    signup(formData);
  };

  return (
    <AuthLayout>
    <div className="w-full max-w-sm">
      <p className="font-display text-2xl text-cream mb-8 md:hidden">Relay</p>

      <div className="bg-surface border border-cream/10 rounded-3xl p-7 shadow-xl shadow-sage/5">
        <h1 className="font-display text-xl text-cream">Create an account</h1>
        <p className="text-cream/60 text-sm mt-1 mb-6">A name, an email and a password.</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="auth-input-label" htmlFor="fullName">Name</label>
            <input
              id="fullName"
              type="text"
              autoComplete="name"
              value={formData.fullName}
              onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
              className="input"
              placeholder=""
            />
          </div>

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
              autoComplete="new-password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              className="input"
              placeholder=""
            />
          </div>

          <button className="auth-btn mt-2" type="submit" disabled={isSigningUp}>
            {isSigningUp ? "Please wait…" : "Create account"}
          </button>
        </form>
      </div>

      <p className="mt-5 text-sm text-cream/60">
        Already registered? <Link to="/login" className="auth-link">Sign in</Link>
      </p>
    </div>
    </AuthLayout>
  );
}
export default SignUpPage;
