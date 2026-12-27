# CloudPilot AI

A cloud-hosted personal AI assistant starter for Vercel. No local model downloads or GPU are required.

## Included in this starter

- Next.js App Router UI with Supabase email/password authentication.
- Gemini-first / Groq-second model routing (only providers with configured keys are attempted).
- Read-only web search via Brave and a restricted arithmetic calculator.
- Bounded agent tool loop.
- Conversation persistence and explicit long-term memory management.
- Supabase Row Level Security.
- Strict free-only policy: no paid provider fallback is configured.

## Important scope and safety notes

This is a starter implementation, not a finished production product.
- The initial tools are read-only (web search and calculator). It does not send email, make purchases, publish, delete external data, or control a computer.
- The memory UI only saves facts when a user explicitly enters them.
- `tool_runs` and approval schema are foundations for adding consequential tools later; no consequential action tool is enabled.
- Model IDs and free-tier eligibility can change. Verify the configured model IDs and account quotas in each provider dashboard.
- Provider fallback occurs on request errors. A model may be unavailable or may not support tool calling; test both providers before relying on failover.
- A Vercel Hobby deployment is intended for personal, non-commercial use and is subject to platform quotas.
- Never expose provider secrets or Supabase service-role keys in browser code.

## 1. Prerequisites

- Node.js 22+
- GitHub account
- Vercel account
- Supabase project
- At least one free-tier model API key (Gemini or Groq)
- Optional Brave Search API key

No model files are downloaded.

## 2. Configure Supabase

1. Create a project at https://supabase.com/dashboard.
2. Open SQL Editor and run `supabase/schema.sql`, then `supabase/documents.sql` (document search; needs the Gemini key).
3. In Authentication > Providers, enable Email.
4. Create your own account (and any other 1–4 permitted accounts).
5. Disable public sign-ups after creating the permitted accounts. If you do not disable sign-ups, anyone may attempt to register.
6. Copy Project URL and publishable/anon key from Project Settings > API.

The app authenticates users with Supabase Auth and passes the signed-in user's access token to API routes. Database access is protected by RLS.

## 3. Configure model providers

- Gemini: https://aistudio.google.com/app/apikey
- Groq: https://console.groq.com/keys
- Brave Search: https://brave.com/search/api/

Set provider keys in `.env.local`. Keep them server-only (no `NEXT_PUBLIC_` prefix).
You can configure only one provider. If both are configured, Gemini is tried first and Groq is tried if Gemini errors.

The default model names in `.env.example` are examples. Confirm they are currently available to your account and support tool/function calling. Change `GEMINI_MODEL` and `GROQ_MODEL` if needed.

## 4. Run locally (application only)

```bash
npm install
cp .env.example .env.local
# Fill in the values in .env.local
npm run dev
```

Open http://localhost:3000. The browser is the only client. The app server runs in Next.js; models execute remotely at provider endpoints.

## 5. Deploy to Vercel

1. Push this folder to a private GitHub repository.
2. In Vercel, select Add New > Project and import the repository.
3. Add all variables from `.env.example` in Project Settings > Environment Variables.
4. Deploy.
5. Open the deployed URL and create/sign in to your account.
6. Test chat, web search, calculator and memory.
7. In Supabase, disable public sign-ups after creating allowed accounts.

Use the Node.js runtime for the chat route. The route has a 60-second maximum duration in this starter. If you later add long-running workflows, use a durable workflow product and verify its plan/usage requirements.

## 6. Environment variables

| Variable | Required | Description |
|---|---|---|
| NEXT_PUBLIC_SUPABASE_URL | Yes | Supabase project URL |
| NEXT_PUBLIC_SUPABASE_ANON_KEY | Yes | Supabase publishable/anon key |
| GOOGLE_GENERATIVE_AI_API_KEY | One of Gemini/Groq | Gemini key |
| GROQ_API_KEY | One of Gemini/Groq | Groq key |
| BRAVE_SEARCH_API_KEY | Optional | Web search |
| GEMINI_MODEL | Optional | Gemini model ID |
| GROQ_MODEL | Optional | Groq model ID |
| MAX_AGENT_STEPS | Optional | Maximum tool-loop steps |
| MAX_SEARCH_RESULTS | Optional | Search result cap |

## 7. Test checklist

- [ ] Sign up with an allowed account.
- [ ] Disable public sign-ups.
- [ ] Sign out and sign back in.
- [ ] Ask a general question.
- [ ] Ask for a current fact to test Brave Search.
- [ ] Ask a calculation to test calculator.
- [ ] Add a memory explicitly, reload, and verify it persists.
- [ ] Delete a memory and verify it disappears.
- [ ] Temporarily remove the Gemini key and test Groq fallback.
- [ ] Exhaust or invalidate both keys and verify the app fails closed without paid fallback.
- [ ] Verify one user cannot access another user's conversations or memories.

## 8. Known next improvements

Before calling this production-ready, add:
- Chat history sidebar and conversation switching.
- Token/cost/usage accounting and per-user rate limits.
- Streaming responses and cancellation.
- Better semantic memory retrieval (pgvector + embeddings).
- Explicit approval queue and approval UI before adding side-effect tools.
- Background durable workflows for tasks that exceed a single request.
- File upload pipeline with malware/type/size checks.
- Observability, retention controls, backups and abuse protection.

## 9. Free-tier reality

"Free-only" means the app does not intentionally select paid model routes or use a paid fallback. It does not guarantee that every provider will remain free, provide unlimited quota, or avoid requiring an account/payment method. Review each provider's current terms and usage dashboard. Configure provider-side spending controls where available.
