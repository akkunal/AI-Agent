import { tool } from "ai";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";

const maxResults = Math.min(Math.max(Number(process.env.MAX_SEARCH_RESULTS || 5), 1), 10);

// Brave's Search plan: $5 per 1,000 requests, with $5 of free credit a month.
const COST_PER_SEARCH_USD = 0.005;
const limitSetting = Number(process.env.BRAVE_MONTHLY_SEARCH_LIMIT || 1000);
const monthlyLimit = Number.isFinite(limitSetting) && limitSetting >= 0 ? limitSetting : 1000;

// Successful searches this calendar month (UTC), as recorded by this app.
async function searchesThisMonth(supabase: SupabaseClient) {
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
  const { count, error } = await supabase.from("tool_runs")
    .select("id", { count: "exact", head: true })
    .eq("tool_name", "webSearch").eq("status", "succeeded").gte("created_at", monthStart);
  return error || count === null ? null : count;
}

export async function searchUsage(supabase: SupabaseClient, thisReply: number) {
  const used = await searchesThisMonth(supabase);
  if (used === null) return null;
  const remaining = Math.max(monthlyLimit - used, 0);
  return { thisReply, used, remaining, limit: monthlyLimit, usedUsd: used * COST_PER_SEARCH_USD, remainingUsd: remaining * COST_PER_SEARCH_USD };
}

export const createWebSearchTool = (supabase: SupabaseClient, userId: string, onSearch: () => void) => tool({
  description: "Search the public web. Each call costs money from a small monthly allowance. Use it only when the user asks you to search or for sources, or when the answer depends on recent or changing facts such as news, prices, releases or schedules. Do not use it for general knowledge, writing, coding, arithmetic or questions about this conversation.",
  inputSchema: z.object({
    query: z.string().min(2).max(300).describe("A concise search query")
  }),
  execute: async ({ query }) => {
    const key = process.env.BRAVE_SEARCH_API_KEY;
    if (!key) return { error: "Web search is not configured. Ask the user to add BRAVE_SEARCH_API_KEY." };
    // Refuse rather than guess: if usage can't be read, don't spend.
    const used = await searchesThisMonth(supabase);
    if (used === null) return { error: "Search usage could not be checked, so no search was made." };
    if (used >= monthlyLimit) return { error: "The monthly search limit is used up. Say so, and answer from your own knowledge." };
    const url = new URL("https://api.search.brave.com/res/v1/web/search");
    url.searchParams.set("q", query);
    url.searchParams.set("count", String(maxResults));
    const response = await fetch(url, {
      headers: { "X-Subscription-Token": key, Accept: "application/json" },
      signal: AbortSignal.timeout(12000),
      cache: "no-store"
    });
    if (!response.ok) return { error: `Search provider returned ${response.status}.` };
    onSearch();
    const { error: logError } = await supabase.from("tool_runs")
      .insert({ user_id: userId, tool_name: "webSearch", status: "succeeded", input: { query } });
    if (logError) console.error("Search usage was not recorded:", logError.message);
    const data = await response.json();
    const results = (data.web?.results || []).slice(0, maxResults).map((item: { title?: string; url?: string; description?: string }) => ({
      title: String(item.title || "").slice(0, 300),
      url: String(item.url || ""),
      description: String(item.description || "").slice(0, 1200)
    }));
    return { query, results };
  }
});

export const calculatorTool = tool({
  description: "Perform basic arithmetic. Use only for numeric calculations; do not evaluate arbitrary code.",
  inputSchema: z.object({
    expression: z.string().min(1).max(100).regex(/^[0-9+\-*/().%\s]+$/)
  }),
  execute: async ({ expression }) => {
    // Parse a restricted arithmetic grammar; never use eval or Function.
    const tokens = expression.match(/\d+(?:\.\d+)?|[()+*/%-]/g);
    if (!tokens || tokens.join("") !== expression.replace(/\s/g, "")) {
      return { error: "Unsupported arithmetic expression." };
    }
    const values: number[] = [];
    const ops: string[] = [];
    const precedence: Record<string, number> = { "+": 1, "-": 1, "*": 2, "/": 2, "%": 2 };
    const apply = () => {
      const op = ops.pop();
      const b = values.pop();
      const a = values.pop();
      if (!op || a === undefined || b === undefined) throw new Error("Invalid expression");
      if ((op === "/" || op === "%") && b === 0) throw new Error("Division by zero");
      values.push(op === "+" ? a+b : op === "-" ? a-b : op === "*" ? a*b : op === "/" ? a/b : a%b);
    };
    try {
      for (const token of tokens) {
        if (/^\d/.test(token)) values.push(Number(token));
        else if (token === "(") ops.push(token);
        else if (token === ")") {
          while (ops.length && ops[ops.length-1] !== "(") apply();
          if (ops.pop() !== "(") throw new Error("Mismatched parentheses");
        } else {
          while (ops.length && ops[ops.length-1] !== "(" && precedence[ops[ops.length-1]] >= precedence[token]) apply();
          ops.push(token);
        }
      }
      while (ops.length) { if (ops[ops.length-1] === "(") throw new Error("Mismatched parentheses"); apply(); }
      if (values.length !== 1 || !Number.isFinite(values[0])) throw new Error("Invalid expression");
      return { expression, result: values[0] };
    } catch (error) {
      return { error: error instanceof Error ? error.message : "Calculation failed." };
    }
  }
});
