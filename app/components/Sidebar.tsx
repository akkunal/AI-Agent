"use client";
import { useState } from "react";
import { supabase, type Chat, type Status } from "../client";
import { Logo } from "./Orb";

const NAMES: Record<string, string> = { google: "Gemini", groq: "Groq" };
export const providerName = (name: string) => NAMES[name] || name;

function toggleTheme() {
  const root = document.documentElement;
  const next = root.dataset.theme === "light" ? "dark" : "light";
  root.dataset.theme = next;
  try { localStorage.setItem("cp-theme", next); } catch {}
}

type Props = {
  open: boolean;
  chats: Chat[];
  activeId: string | null;
  locked: boolean;
  email: string;
  status: Status | null;
  failed: string[];
  onOpenChat: (id: string) => void;
  onMemories: () => void;
  onDocuments: () => void;
};

export default function Sidebar({ open, chats, activeId, locked, email, status, failed, onOpenChat, onMemories, onDocuments }: Props) {
  const [query, setQuery] = useState("");
  const shown = chats.filter((c) => c.title.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <aside className={`sidebar glass${open ? " open" : ""}`}>
      <div className="brand"><Logo />CloudPilot</div>
      <button className="btn btn-primary" onClick={() => onOpenChat("")} disabled={locked}>+ New conversation</button>
      <input className="field" type="search" placeholder="Search conversations" aria-label="Search conversations" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="mono section-label">Recent</div>
      <nav className="chat-list">
        {shown.map((c) => (
          <button key={c.id} className="chat-item" aria-current={c.id === activeId} title={c.title} disabled={locked} onClick={() => onOpenChat(c.id)}>{c.title}</button>
        ))}
        {!shown.length && <span className="muted section-label">{query ? "No matches" : "No conversations yet"}</span>}
      </nav>
      <button className="btn" onClick={onDocuments}>Documents</button>
      <button className="btn" onClick={onMemories}>Saved memories</button>
      <div className="sidebar-foot">
        {status?.providers.map((p) => (
          <div className="health" key={p.name} title={p.model}>
            <b data-ok={!failed.includes(p.name)} />{providerName(p.name)} {failed.includes(p.name) ? "failed last request" : "configured"}
          </div>
        ))}
        {status && <div className="health"><b data-ok={status.search ? "true" : "off"} />Web search {status.search ? "configured" : "off"}</div>}
        <div className="email muted" title={email}>{email}</div>
        <div className="sidebar-row">
          <button className="btn" onClick={toggleTheme}>Light / dark</button>
          <button className="btn" onClick={() => supabase.auth.signOut()}>Sign out</button>
        </div>
      </div>
    </aside>
  );
}
