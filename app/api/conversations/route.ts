import { NextRequest, NextResponse } from "next/server";
import { supabaseForUser } from "@/lib/supabase";
export const runtime = "nodejs";
export async function GET(request: NextRequest) {
  const token = (request.headers.get("authorization") || "").replace(/^Bearer /, "");
  if (!token) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const supabase = supabaseForUser(token);
  const { data: { user } } = await supabase.auth.getUser(token);
  if (!user) return NextResponse.json({ error: "Invalid session." }, { status: 401 });
  const { data, error } = await supabase.from("conversations").select("id,title,created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(30);
  if (error) return NextResponse.json({ error: "Could not load conversations." }, { status: 500 });
  return NextResponse.json({ conversations: data });
}
