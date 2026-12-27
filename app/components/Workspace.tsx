"use client";
import { useEffect, useRef, useState } from "react";
import { api, fetchChats, fetchMessages, streamChat, type Chat, type Msg, type Status } from "../client";
import Documents from "./Documents";
import IntelPanel, { IDLE, type Activity } from "./IntelPanel";
import Memories from "./Memories";
import { Logo, Orb, STATE_LABEL } from "./Orb";
import Sidebar, { providerName } from "./Sidebar";

const SUGGESTIONS = [
  { title: "Research something", hint: "Search the web with sources", prompt: "Search the web and give me sources on: " },
  { title: "Analyse a document", hint: "Upload a file and ask", prompt: "Summarise the key points of my latest document.", documents: true },
  { title: "Solve a problem", hint: "Work through it step by step", prompt: "Help me solve this problem step by step: " },
  { title: "Build something", hint: "Plan it, then make it", prompt: "Help me plan and build: " }
];

function Message({ message }: { message: Msg }) {
  const { search } = message;
  return (
    <article className={`message ${message.role}`}>
      <div className="message-who mono">{message.role === "user" ? "You" : <><Logo size={16} />CloudPilot</>}</div>
      <div className="message-text">{message.content}</div>
      {message.provider && <div className="message-meta">{providerName(message.provider)} · free-tier route</div>}
      {search && (
        <div className="message-meta">
          Web search: {search.thisReply} used for this reply. This month: {search.used} of {search.limit} used (about ${search.usedUsd.toFixed(2)}), {search.remaining} left (about ${search.remainingUsd.toFixed(2)}). Estimate counted by this app; check the Brave dashboard for billing.
        </div>
      )}
    </article>
  );
}

export default function Workspace({ email }: { email: string }) {
  const [chats, setChats] = useState<Chat[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [status, setStatus] = useState<Status | null>(null);
  const [failed, setFailed] = useState<string[]>([]);
  const [activity, setActivity] = useState<Activity>(IDLE);
  const [useSearch, setUseSearch] = useState(true);
  const [panelChoice, setPanelChoice] = useState<boolean | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [memoriesOpen, setMemoriesOpen] = useState(false);
  const [documentsOpen, setDocumentsOpen] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const request = useRef<AbortController | null>(null);

  const locked = busy || loading;
  // Closed until the agent is working, unless the user has chosen.
  const panelOpen = panelChoice ?? busy;

  // Reopen the most recent chat after sign-in or a reload.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await fetchChats();
        const latest = list.length ? await fetchMessages(list[0].id) : [];
        if (cancelled) return;
        setChats(list); setConversationId(list[0]?.id ?? null); setMessages(latest);
      } catch {
        if (!cancelled) setError("Could not load your saved chats. Reload to try again.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    api("/api/status").then((s) => { if (!cancelled) setStatus(s); }).catch(() => {});
    return () => { cancelled = true; };
  }, []);

  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => { bottom.current?.scrollIntoView({ block: "end" }); }, [messages, draft, busy]);

  async function openChat(id: string) {
    setMenuOpen(false); setError(""); setMessages([]); setActivity(IDLE); setConversationId(id || null);
    if (!id) { composer.current?.focus(); return; }
    setLoading(true);
    try { setMessages(await fetchMessages(id)); }
    catch { setConversationId(null); setError("Could not open that chat."); }
    finally { setLoading(false); }
  }

  async function send() {
    const text = input.trim();
    if (!text || locked) return;
    const isNew = !conversationId;
    setInput(""); setError(""); setDraft(""); setBusy(true); setFailed([]);
    setMessages((m) => [...m, { role: "user", content: text }]);
    setActivity({ ...IDLE, state: "thinking" });
    request.current = new AbortController();
    try {
      await streamChat({ message: text, conversationId, webSearch: useSearch }, (event) => {
        if (event.type === "meta") {
          setConversationId(event.conversationId);
          setActivity((a) => ({ ...a, memories: event.memories, maxSteps: event.maxSteps }));
        } else if (event.type === "status") {
          setActivity((a) => ({ ...a, state: event.state, tool: event.tool || a.tool, step: event.step, provider: event.provider, model: event.model }));
        } else if (event.type === "reset") {
          setDraft("");
        } else if (event.type === "text") {
          setDraft((d) => d + event.text);
        } else if (event.type === "provider-failed") {
          setFailed((f) => [...f, event.provider]);
        } else if (event.type === "done") {
          setDraft("");
          setMessages((m) => [...m, { role: "assistant", content: event.answer, provider: event.provider, search: event.search }]);
          setActivity((a) => ({ ...a, state: "done" }));
        } else {
          throw new Error(event.error);
        }
      }, request.current.signal);
    } catch (e) {
      setDraft(""); setInput(text);
      setActivity((a) => ({ ...a, state: "error" }));
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
      // A failed list refresh shouldn't look like a failed reply.
      if (isNew) fetchChats().then(setChats).catch(() => {});
    }
  }

  function suggest({ prompt, documents }: (typeof SUGGESTIONS)[number]) {
    setInput(prompt);
    if (documents) setDocumentsOpen(true);
    else composer.current?.focus();
  }

  const health = !status ? "—"
    : !failed.length ? (activity.state === "done" ? "Healthy" : "Configured")
    : failed.length < status.providers.length ? `${failed.map(providerName).join(", ")} failed` : "All failed";

  return (
    <div className={`app${panelOpen ? " with-panel" : ""}`}>
      <Sidebar open={menuOpen} chats={chats} activeId={conversationId} locked={locked} email={email} status={status} failed={failed} onOpenChat={openChat} onMemories={() => { setMenuOpen(false); setMemoriesOpen(true); }} onDocuments={() => { setMenuOpen(false); setDocumentsOpen(true); }} />

      <main className="workspace" onClick={() => menuOpen && setMenuOpen(false)}>
        <div className="topbar">
          <button className="btn menu-button" aria-label="Open menu" onClick={(e) => { e.stopPropagation(); setMenuOpen(!menuOpen); }}>☰</button>
          <span className="pill mono"><Orb state={activity.state} size={26} />{STATE_LABEL[activity.state]}</span>
          <span className="spacer" />
          <button className="btn" aria-pressed={panelOpen} onClick={() => setPanelChoice(!panelOpen)}>Activity</button>
        </div>

        <div className="scroller">
          {!messages.length && !loading ? (
            <div className="hero column">
              <Orb state={activity.state} size={150} />
              <h2>Your thoughts. My intelligence.</h2>
              <p className="muted">What would you like to explore today?</p>
              <div className="suggestions">
                {SUGGESTIONS.map((s) => (
                  <button key={s.title} className="glass" onClick={() => suggest(s)}><strong>{s.title}</strong><span>{s.hint}</span></button>
                ))}
              </div>
            </div>
          ) : (
            <div className="column">
              {loading && <p className="muted">Loading conversation…</p>}
              {messages.map((m, i) => <Message key={i} message={m} />)}
              {draft && <Message message={{ role: "assistant", content: draft }} />}
              {busy && <div className="working" role="status"><Orb state={activity.state} size={44} />{STATE_LABEL[activity.state]}…</div>}
              <div ref={bottom} />
            </div>
          )}
        </div>

        <div className="composer-wrap">
          {error && <p className="error footnote" role="alert">{error}</p>}
          <form className="composer glass" onSubmit={(e) => { e.preventDefault(); send(); }}>
            <textarea
              ref={composer}
              rows={1}
              value={input}
              placeholder="Ask CloudPilot anything…"
              aria-label="Message"
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }}
            />
            <div className="composer-bar">
              <button type="button" className="toggle" onClick={() => setDocumentsOpen(true)}>+ Documents</button>
              <button type="button" className="toggle" aria-pressed={useSearch && status?.search !== false} disabled={status?.search === false} onClick={() => setUseSearch(!useSearch)}>
                Web search {useSearch && status?.search !== false ? "on" : "off"}
              </button>
              <button className="send" aria-label="Send" disabled={locked || !input.trim()}>↑</button>
            </div>
          </form>
          <p className="footnote">Read-only tools only. CloudPilot can be wrong, so check important facts.</p>
        </div>
      </main>

      {panelOpen && <IntelPanel activity={activity} health={health} />}
      {documentsOpen && <Documents onClose={() => setDocumentsOpen(false)} />}
      {memoriesOpen && <Memories onClose={() => setMemoriesOpen(false)} />}
    </div>
  );
}
