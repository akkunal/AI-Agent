"use client";
import { useEffect, useState } from "react";
import { api, type Memory } from "../client";

export default function Memories({ onClose }: { onClose: () => void }) {
  const [memories, setMemories] = useState<Memory[] | null>(null);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api("/api/memory").then((d) => setMemories(d.memories || [])).catch((e) => setError(e.message));
  }, []);

  async function save() {
    if (!draft.trim()) return;
    try {
      const { memory } = await api("/api/memory", { method: "POST", body: JSON.stringify({ content: draft }) });
      setDraft(""); setError(""); setMemories((m) => [memory, ...(m || [])]);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save memory."); }
  }

  async function remove(id: string) {
    try {
      await api(`/api/memory?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      setMemories((m) => (m || []).filter((x) => x.id !== id));
    } catch (e) { setError(e instanceof Error ? e.message : "Could not delete memory."); }
  }

  return (
    <>
      <div className="drawer-shade" onClick={onClose} />
      <section className="drawer glass" aria-label="Saved memories">
        <header><h2>Saved memories</h2><button className="btn btn-ghost" onClick={onClose}>Close</button></header>
        <ul>
          {memories?.map((m) => (
            <li key={m.id}><span>{m.content}</span><button className="btn btn-ghost muted" onClick={() => remove(m.id)}>Delete</button></li>
          ))}
          {memories === null && !error && <li className="muted">Loading…</li>}
          {memories?.length === 0 && <li className="muted">Nothing saved yet.</li>}
        </ul>
        {error && <p className="error" role="alert">{error}</p>}
        <form className="sidebar-row" onSubmit={(e) => { e.preventDefault(); save(); }}>
          <input className="field" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Add something to remember" aria-label="New memory" />
          <button className="btn" type="submit" style={{ flex: "none" }}>Save</button>
        </form>
      </section>
    </>
  );
}
