 "use client";
import { useEffect, useState } from "react";
import { createClient, type Session } from "@supabase/supabase-js";

type Memory = { id: string; content: string };
type Msg = { role: "user" | "assistant"; content: string };
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL || "https://example.supabase.co", process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "missing");

export default function Home() {
  const [session, setSession] = useState<Session | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [memories, setMemories] = useState<Memory[]>([]);
  const [memoryDraft, setMemoryDraft] = useState("");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => listener.subscription.unsubscribe();
  }, []);

  async function auth(mode: "in" | "up") {
    setError("");
    const result = mode === "in"
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password });
    if (result.error) setError(result.error.message);
    else setSession(result.data.session);
  }

  async function token() {
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token || "";
  }

  async function send() {
    const text = input.trim();
    if (!text || busy || !session) return;
    setInput(""); setError(""); setMessages(m => [...m, { role: "user", content: text }]); setBusy(true);
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await token()}` },
        body: JSON.stringify({ message: text, conversationId })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Request failed");
      setConversationId(data.conversationId);
      setMessages(m => [...m, { role: "assistant", content: `${data.answer}\n\n— ${data.provider} · free-tier route` }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally { setBusy(false); }
  }

  async function loadMemories() {
    const res = await fetch("/api/memory", { headers: { Authorization: `Bearer ${await token()}` } });
    const data = await res.json(); if (res.ok) setMemories(data.memories || []);
  }
  async function saveMemory() {
    if (!memoryDraft.trim()) return;
    const res = await fetch("/api/memory", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${await token()}` }, body: JSON.stringify({ content: memoryDraft }) });
    const data = await res.json();
    if (!res.ok) setError(data.error || "Could not save memory.");
    else { setMemoryDraft(""); setMemories(m => [data.memory, ...m]); }
  }
  async function deleteMemory(id: string) {
    const res = await fetch(`/api/memory?id=${encodeURIComponent(id)}`, { method: "DELETE", headers: { Authorization: `Bearer ${await token()}` } });
    if (res.ok) setMemories(m => m.filter(x => x.id !== id));
  }

  if (!session) return <main className="shell"><div className="panel" style={{maxWidth:440,margin:"8vh auto",padding:28}}>
    <h1 style={{fontSize:30,fontWeight:700}}>CloudPilot AI</h1><p className="muted">Your private cloud-hosted AI assistant. No local models required.</p>
    <label className="muted">Email</label><input className="field" value={email} onChange={e=>setEmail(e.target.value)} type="email" style={{margin:"6px 0 14px"}}/>
    <label className="muted">Password</label><input className="field" value={password} onChange={e=>setPassword(e.target.value)} type="password" style={{margin:"6px 0 16px"}}/>
    <div style={{display:"flex",gap:10}}><button className="btn" onClick={()=>auth("in")}>Sign in</button><button className="btn" style={{background:"#263246"}} onClick={()=>auth("up")}>Create account</button></div>
    {error && <p style={{color:"#fca5a5"}}>{error}</p>}
    <p className="muted" style={{fontSize:12,marginTop:18}}>For a private 1–5 user deployment, disable public sign-ups in Supabase after creating your accounts.</p>
  </div></main>;

  return <main className="shell">
    <header style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:24}}>
      <div><h1 style={{fontSize:28,fontWeight:700}}>CloudPilot AI</h1><p className="muted" style={{margin:0}}>Cloud-first autonomous assistant</p></div>
      <div style={{display:"flex",gap:8}}><button className="btn" style={{background:"#263246"}} onClick={()=>{loadMemories();}}>Memory</button><button className="btn" style={{background:"#263246"}} onClick={()=>supabase.auth.signOut()}>Sign out</button></div>
    </header>
    <section className="panel" style={{padding:18,minHeight:420}}>
      {messages.length===0 && <div style={{padding:"54px 10px",textAlign:"center"}}><h2 style={{fontSize:23}}>What can I help you with?</h2><p className="muted">Ask questions, research the web, or run calculations.</p><p className="muted" style={{fontSize:12}}>Read-only tools are autonomous. External actions are not enabled in this starter.</p></div>}
      <div style={{display:"grid",gap:16}}>{messages.map((m,i)=><div key={i} style={{background:m.role==="user"?"#18243a":"#0b1220",padding:14,borderRadius:12}}><b style={{fontSize:12,color:m.role==="user"?"#a5b4fc":"#86efac"}}>{m.role==="user"?"YOU":"CLOUDPILOT"}</b><div className="message" style={{marginTop:7}}>{m.content}</div></div>)}</div>
      {busy && <p className="muted">CloudPilot is thinking and may use tools…</p>}
    </section>
    <form className="panel" style={{padding:12,marginTop:12,display:"flex",gap:10}} onSubmit={e=>{e.preventDefault();send();}}>
      <input className="field" value={input} onChange={e=>setInput(e.target.value)} placeholder="Ask CloudPilot anything…" />
      <button className="btn" disabled={busy || !input.trim()}>Send</button>
    </form>
    {error && <p style={{color:"#fca5a5"}}>{error}</p>}
    {memories.length>0 && <section className="panel" style={{padding:16,marginTop:16}}><h3 style={{fontWeight:700}}>Saved memories</h3>{memories.map(m=><div key={m.id} style={{display:"flex",justifyContent:"space-between",gap:12,padding:"8px 0",borderBottom:"1px solid #263246"}}><span>{m.content}</span><button onClick={()=>deleteMemory(m.id)} className="muted">Delete</button></div>)}
    <input className="field" value={memoryDraft} onChange={e=>setMemoryDraft(e.target.value)} placeholder="Add a memory explicitly…" style={{marginTop:12}}/><button className="btn" style={{marginTop:8}} onClick={saveMemory}>Save memory</button></section>}
    <p className="muted" style={{fontSize:12,marginTop:18}}>Model selection is automatic. Provider availability and free-tier quotas can change. No paid fallback is configured.</p>
  </main>;
}
