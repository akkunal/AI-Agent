// Shared by the chat route and the page: one JSON event per line of the reply.
export type SearchUsage = { thisReply: number; used: number; remaining: number; limit: number; usedUsd: number; remainingUsd: number };

export type ChatEvent =
  | { type: "meta"; conversationId: string; memories: number; maxSteps: number }
  | { type: "status"; state: "thinking" | "searching" | "reading" | "tool" | "writing"; tool?: string; step: number; provider: string; model: string }
  | { type: "reset" }
  | { type: "text"; text: string }
  | { type: "provider-failed"; provider: string }
  | { type: "done"; answer: string; provider: string; search: SearchUsage | null }
  | { type: "error"; error: string };
