"use client";
import { useEffect, useState } from "react";
import { api, authHeaders } from "../client";

type Doc = { id: string; name: string; chunk_count: number };

export default function Documents({ onClose }: { onClose: () => void }) {
  const [docs, setDocs] = useState<Doc[] | null>(null);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState("");

  useEffect(() => {
    api("/api/documents").then((d) => setDocs(d.documents || [])).catch((e) => setError(e.message));
  }, []);

  async function upload(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    setError("");
    if (file.size > 4 * 1024 * 1024) return setError("Files can be up to 4 MB.");
    setUploading(file.name);
    try {
      const form = new FormData();
      form.set("file", file);
      const res = await fetch("/api/documents", { method: "POST", headers: await authHeaders(), body: form });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Upload failed.");
      setDocs((d) => [body.document, ...(d || [])]);
    } catch (e) { setError(e instanceof Error ? e.message : "Upload failed."); }
    finally { setUploading(""); }
  }

  async function remove(id: string) {
    try {
      await api(`/api/documents?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      setDocs((d) => (d || []).filter((x) => x.id !== id));
    } catch (e) { setError(e instanceof Error ? e.message : "Could not delete the document."); }
  }

  return (
    <>
      <div className="drawer-shade" onClick={onClose} />
      <section className="drawer glass" aria-label="Documents">
        <header><h2>Documents</h2><button className="btn btn-ghost" onClick={onClose}>Close</button></header>
        <p className="muted">Ask questions about your files. Their text is sent to Google to be indexed, and free-tier data may be used to improve Google products, so don&apos;t upload company or confidential documents.</p>
        <label className="btn btn-primary upload">
          {uploading ? `Reading ${uploading}…` : "Upload PDF, TXT, MD or CSV (up to 4 MB)"}
          <input type="file" accept=".pdf,.txt,.md,.csv" disabled={Boolean(uploading)} onChange={(e) => upload(e.currentTarget)} />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <ul>
          {docs?.map((d) => (
            <li key={d.id}><span>{d.name}<br /><small className="muted">{d.chunk_count} {d.chunk_count === 1 ? "passage" : "passages"}</small></span><button className="btn btn-ghost muted" onClick={() => remove(d.id)}>Delete</button></li>
          ))}
          {docs === null && !error && <li className="muted">Loading…</li>}
          {docs?.length === 0 && <li className="muted">No documents yet.</li>}
        </ul>
      </section>
    </>
  );
}
