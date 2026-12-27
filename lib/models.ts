import { google } from "@ai-sdk/google";
import { groq } from "@ai-sdk/groq";

export type ProviderName = "google" | "groq";

export function getModel(provider: ProviderName) {
  if (provider === "google") return google(process.env.GEMINI_MODEL || "gemini-3.5-flash-lite");
  return groq(process.env.GROQ_MODEL || "openai/gpt-oss-120b");
}

export function availableProviders(): ProviderName[] {
  const providers: ProviderName[] = [];
  if (process.env.GOOGLE_GENERATIVE_AI_API_KEY) providers.push("google");
  if (process.env.GROQ_API_KEY) providers.push("groq");
  return providers;
}
