"use client";

import { useState } from "react";
import type { FormEvent } from "react";

export default function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "Sign in failed.");
      window.location.assign("/admin");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to sign in.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="cms-login-page">
      <div className="cms-login-shape cms-login-shape-a" aria-hidden="true" />
      <div className="cms-login-shape cms-login-shape-b" aria-hidden="true" />
      <a href="/" className="cms-login-brand">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="cms-brand-logo" src="/images/logo-rm.jpg" alt="RM Logo" width={36} height={36} />
        <span className="cms-login-brand-text">
          <strong>Raden Mahesa</strong>
          <small>Portfolio CMS</small>
        </span>
      </a>
      <form className="cms-login-card" onSubmit={handleSubmit}>
        <div className="cms-eyebrow">PRIVATE ADMINISTRATION</div>
        <h1>Welcome <span>back.</span></h1>
        <p>Sign in to manage your personal website, projects, media library, and published content.</p>
        <label htmlFor="admin-email">Email address</label>
        <input id="admin-email" type="email" autoComplete="username" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="admin@example.com" />
        <label htmlFor="admin-password">Password</label>
        <input id="admin-password" type="password" autoComplete="current-password" required maxLength={256} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" />
        {error && <p className="cms-error" role="alert">{error}</p>}
        <button className="cms-primary-button" type="submit" disabled={loading}>{loading ? "Signing in…" : "Sign in to CMS →"}</button>
        <a className="cms-back-link" href="/">← Back to public website</a>
      </form>
      <p className="cms-login-foot">AUTHORIZED ACCESS ONLY · RADEN MAHESA</p>
    </main>
  );
}
