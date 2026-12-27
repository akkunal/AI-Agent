import { createClient } from "@supabase/supabase-js";
import type { ChatEvent, SearchUsage } from "@/lib/events";

export type Msg = { role: "user" | "assistant"; content: string; provider?: string | null; search?: SearchUsage | null };
export type Chat = { id: string; title: string };
export type Memory = { id: string; content: string };
export type Status = { providers: { name: string; model: string }[]; search: boolean };

export const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL || "https://example.supabase.co", process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "missing");

export async function authHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  return { Authorization: `Bearer ${data.session?.access_token || ""}` };
}

export async function api(path: string, init: RequestInit = {}) {
  const res = await fetch(path, { ...init, headers: { "Content-Type": "application/json", ...(await authHeaders()) } });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error || "Request failed");
  return body;
}

export const fetchChats = async (): Promise<Chat[]> => (await api("/api/conversations")).conversations || [];

export async function fetchMessages(id: string): Promise<Msg[]> {
  const { messages } = await api(`/api/history?conversationId=${encodeURIComponent(id)}`);
  return messages.map((m: Msg & { model_provider?: string | null }) => ({ role: m.role, content: m.content, provider: m.model_provider }));
}

// Sends one message and reports each progress event as it arrives.
export async function streamChat(payload: { message: string; conversationId: string | null; webSearch: boolean }, onEvent: (event: ChatEvent) => void, signal: AbortSignal) {
  const res = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(await authHeaders()) },
    body: JSON.stringify(payload),
    signal
  });
  if (!res.ok || !res.body) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || "Request failed");
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let finished = false;
  for (;;) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";
    for (const line of lines) {
      if (!line) continue;
      const event = JSON.parse(line) as ChatEvent;
      if (event.type === "done" || event.type === "error") finished = true;
      onEvent(event);
    }
    if (done) break;
  }
  if (!finished) throw new Error("The reply was cut off. Please try again.");
}
