 "use client";
import { useEffect, useState } from "react";
import { createClient, type Session } from "@supabase/supabase-js";

type Memory = { id: string; content: string };
type Msg = { role: "user" | "assistant"; content: string };
type Chat = { id: string; title: string };
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL || "https://example.supabase.co", process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "missing");

const withProvider = (content: string, provider?: string | null) =>
  provider ? `${content}\n\n— ${provider} · free-tier route` : content;

type SearchUsage = { thisReply: number; used: number; remaining: number; limit: number; usedUsd: number; remainingUsd: number };

const searchNote = (s?: SearchUsage | null) => s
  ? `\nWeb search: ${s.thisReply} used for this reply. This month: ${s.used} of ${s.limit} used (about $${s.usedUsd.toFixed(2)}), ${s.remaining} left (about $${s.remainingUsd.toFixed(2)}). Estimate counted by this app; check the Brave dashboard for billing.`
  : "";

async function getJson(path: string) {
  const { data } = await supabase.auth.getSession();
  const res = await fetch(path, { headers: { Authorization: `Bearer ${data.session?.access_token || ""}` } });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error || "Request failed");
  return body;
}

const fetchChats = async (): Promise<Chat[]> => (await getJson("/api/conversations")).conversations || [];

async function fetchMessages(id: string): Promise<Msg[]> {
  const { messages } = await getJson(`/api/history?conversationId=${encodeURIComponent(id)}`);
  return messages.map((m: Msg & { model_provider?: string | null }) => ({ role: m.role, content: withProvider(m.content, m.model_provider) }));
}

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
  const [chats, setChats] = useState<Chat[]>([]);
  const [loadingChat, setLoadingChat] = useState(false);
  const userId = session?.user.id;

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      // Don't leave one account's chats on screen for the next.
      if (!next) { setMessages([]); setConversationId(null); setChats([]); setMemories([]); setError(""); }
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  // After sign-in or a reload, reopen the most recent chat.
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    (async () => {
      setLoadingChat(true);
      try {
        const list = await fetchChats();
        const latest = list.length ? await fetchMessages(list[0].id) : [];
        if (cancelled) return;
        setChats(list); setConversationId(list[0]?.id ?? null); setMessages(latest);
      } catch {
        if (!cancelled) setError("Could not load your saved chats. Reload to try again.");
      } finally {
        if (!cancelled) setLoadingChat(false);
      }
    })();
    return () => { cancelled = true; setLoadingChat(false); };
  }, [userId]);

  async function openChat(id: string) {
    setError(""); setMessages([]); setConversationId(id || null);
    if (!id) return;
    setLoadingChat(true);
    try { setMessages(await fetchMessages(id)); }
    catch { setConversationId(null); setError("Could not open that chat."); }
    finally { setLoadingChat(false); }
  }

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
    if (!text || busy || loadingChat || !session) return;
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
      setMessages(m => [...m, { role: "assistant", content: withProvider(data.answer, data.provider) + searchNote(data.search) }]);
      // A new chat now exists; a failed list refresh shouldn't look like a failed reply.
      if (!conversationId) fetchChats().then(setChats).catch(() => {});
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
    <div style={{display:"flex",gap:10,marginBottom:12}}>
      <select className="field" aria-label="Saved chats" value={conversationId ?? ""} onChange={e=>openChat(e.target.value)} disabled={busy || loadingChat}>
        <option value="">New chat</option>
        {chats.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}
      </select>
      <button className="btn" style={{background:"#263246",whiteSpace:"nowrap"}} onClick={()=>openChat("")} disabled={busy || loadingChat}>New chat</button>
    </div>
    <section className="panel" style={{padding:18,minHeight:420}}>
      {loadingChat && <p className="muted">Loading chat…</p>}
      {messages.length===0 && !loadingChat && <div style={{padding:"54px 10px",textAlign:"center"}}><h2 style={{fontSize:23}}>What can I help you with?</h2><p className="muted">Ask questions, research the web, or run calculations.</p><p className="muted" style={{fontSize:12}}>Read-only tools are autonomous. External actions are not enabled in this starter.</p></div>}
      <div style={{display:"grid",gap:16}}>{messages.map((m,i)=><div key={i} style={{background:m.role==="user"?"#18243a":"#0b1220",padding:14,borderRadius:12}}><b style={{fontSize:12,color:m.role==="user"?"#a5b4fc":"#86efac"}}>{m.role==="user"?"YOU":"CLOUDPILOT"}</b><div className="message" style={{marginTop:7}}>{m.content}</div></div>)}</div>
      {busy && <p className="muted">CloudPilot is thinking and may use tools…</p>}
    </section>
    <form className="panel" style={{padding:12,marginTop:12,display:"flex",gap:10}} onSubmit={e=>{e.preventDefault();send();}}>
      <input className="field" value={input} onChange={e=>setInput(e.target.value)} placeholder="Ask CloudPilot anything…" />
      <button className="btn" disabled={busy || loadingChat || !input.trim()}>Send</button>
    </form>
    {error && <p style={{color:"#fca5a5"}}>{error}</p>}
    {memories.length>0 && <section className="panel" style={{padding:16,marginTop:16}}><h3 style={{fontWeight:700}}>Saved memories</h3>{memories.map(m=><div key={m.id} style={{display:"flex",justifyContent:"space-between",gap:12,padding:"8px 0",borderBottom:"1px solid #263246"}}><span>{m.content}</span><button onClick={()=>deleteMemory(m.id)} className="muted">Delete</button></div>)}
    <input className="field" value={memoryDraft} onChange={e=>setMemoryDraft(e.target.value)} placeholder="Add a memory explicitly…" style={{marginTop:12}}/><button className="btn" style={{marginTop:8}} onClick={saveMemory}>Save memory</button></section>}
    <p className="muted" style={{fontSize:12,marginTop:18}}>Model selection is automatic. Provider availability and free-tier quotas can change. No paid fallback is configured.</p>
  </main>;
}
