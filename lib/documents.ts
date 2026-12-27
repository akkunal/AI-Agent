import { google } from "@ai-sdk/google";
import type { SupabaseClient } from "@supabase/supabase-js";
import { embed, embedMany, tool } from "ai";
import { z } from "zod";

const model = google.embedding("gemini-embedding-2");
const providerOptions = { google: { outputDimensionality: 768 } };
const CHUNK_SIZE = 1200;
const CHUNK_OVERLAP = 200;
export const MAX_CHUNKS = 200;

// Overlapping passages, broken at a paragraph, sentence or word where possible.
export function chunkText(text: string) {
  const clean = text.replace(/\r\n/g, "\n").replace(/\u0000/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  const chunks: string[] = [];
  let start = 0;
  while (start < clean.length && chunks.length <= MAX_CHUNKS) {
    let end = Math.min(start + CHUNK_SIZE, clean.length);
    if (end < clean.length) {
      const window = clean.slice(start, end);
      const cut = [window.lastIndexOf("\n\n"), window.lastIndexOf(". "), window.lastIndexOf(" ")].find((i) => i > CHUNK_SIZE / 2);
      if (cut !== undefined) end = start + cut + 1;
    }
    chunks.push(clean.slice(start, end).trim());
    if (end >= clean.length) break;
    start = end - CHUNK_OVERLAP;
  }
  return chunks.filter(Boolean);
}

// gemini-embedding-2 takes its task as a text prefix, not a setting.
export async function embedChunks(title: string, chunks: string[]) {
  const { embeddings } = await embedMany({
    model,
    values: chunks.map((c) => `title: ${title} | text: ${c}`),
    providerOptions,
    abortSignal: AbortSignal.timeout(50000)
  });
  return embeddings;
}

export const createDocumentSearchTool = (supabase: SupabaseClient, onSources: (names: string[]) => void) => tool({
  description: "Search the user's uploaded documents and return the most relevant passages. Use it whenever the question could be answered by those documents.",
  inputSchema: z.object({ query: z.string().min(2).max(500).describe("What to look for in the documents") }),
  execute: async ({ query }) => {
    try {
      const { embedding } = await embed({ model, value: `task: search result | query: ${query}`, providerOptions, abortSignal: AbortSignal.timeout(12000) });
      const { data, error } = await supabase.rpc("match_document_chunks", { query_embedding: JSON.stringify(embedding), match_count: 6 });
      if (error) return { error: "Document search failed." };
      const passages = (data || []) as { name: string; content: string }[];
      onSources(passages.map((p) => p.name));
      return { passages: passages.map((p) => ({ file: p.name, excerpt: p.content })) };
    } catch {
      return { error: "Document search is unavailable right now." };
    }
  }
});
