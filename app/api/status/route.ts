import { NextRequest, NextResponse } from "next/server";
import { availableProviders, getModel } from "@/lib/models";
import { supabaseForUser } from "@/lib/supabase";
export const runtime = "nodejs";

// Which models and tools are configured. Never returns key values.
export async function GET(request: NextRequest) {
  const token = (request.headers.get("authorization") || "").replace(/^Bearer /, "");
  if (!token) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { data: { user } } = await supabaseForUser(token).auth.getUser(token);
  if (!user) return NextResponse.json({ error: "Invalid session." }, { status: 401 });
  return NextResponse.json({
    providers: availableProviders().map((name) => ({ name, model: getModel(name).modelId })),
    search: Boolean(process.env.BRAVE_SEARCH_API_KEY)
  });
}
