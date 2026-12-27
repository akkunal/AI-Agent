import { NextRequest, NextResponse } from "next/server";
import { supabaseForUser } from "@/lib/supabase";
export const runtime = "nodejs";
export async function GET(request: NextRequest) {
  const token = (request.headers.get("authorization") || "").replace(/^Bearer /, "");
  const id = request.nextUrl.searchParams.get("conversationId");
  if (!token || !id) return NextResponse.json({ error: "Sign in and provide a conversation id." }, { status: 400 });
  const supabase = supabaseForUser(token);
  const { data: { user } } = await supabase.auth.getUser(token);
  if (!user) return NextResponse.json({ error: "Invalid session." }, { status: 401 });
  const { data, error } = await supabase.from("messages").select("id,role,content,model_provider,created_at").eq("conversation_id", id).eq("user_id", user.id).order("created_at", { ascending: false }).order("role", { ascending: true }).limit(100);
  if (error) return NextResponse.json({ error: "Could not load messages." }, { status: 500 });
  // Newest 100, returned oldest-first.
  return NextResponse.json({ messages: data.reverse() });
}
