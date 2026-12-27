"use client";
import { useState } from "react";
import { supabase } from "../client";
import { Orb } from "./Orb";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function auth(mode: "in" | "up") {
    setError(""); setNotice("");
    const result = mode === "in"
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password });
    if (result.error) setError(result.error.message);
    else if (!result.data.session) setNotice("Check your email for a confirmation link, then sign in.");
  }

  return (
    <main className="login">
      <form className="login-card glass" onSubmit={(e) => { e.preventDefault(); auth("in"); }}>
        <header>
          <Orb state="idle" size={96} />
          <h1>CloudPilot AI</h1>
          <span className="mono muted">Your personal intelligence observatory</span>
        </header>
        <label>Email<input className="field" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
        <label>Password<input className="field" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
        <div className="login-actions">
          <button className="btn btn-primary" type="submit">Sign in</button>
          <button className="btn" type="button" onClick={() => auth("up")}>Create account</button>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        {notice && <p className="muted" role="status">{notice}</p>}
      </form>
    </main>
  );
}
