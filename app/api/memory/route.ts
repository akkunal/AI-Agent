import { NextRequest, NextResponse } from "next/server";
import { supabaseForUser } from "@/lib/supabase";
export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const token = (request.headers.get("authorization") || "").replace(/^Bearer /, "");
  if (!token) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const supabase = supabaseForUser(token);
  const { data: { user } } = await supabase.auth.getUser(token);
  if (!user) return NextResponse.json({ error: "Invalid session." }, { status: 401 });
  const { data, error } = await supabase.from("memories").select("id,content,created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(50);
  if (error) return NextResponse.json({ error: "Could not load memories." }, { status: 500 });
  return NextResponse.json({ memories: data });
}

export async function POST(request: NextRequest) {
  const token = (request.headers.get("authorization") || "").replace(/^Bearer /, "");
  if (!token) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const supabase = supabaseForUser(token);
  const { data: { user } } = await supabase.auth.getUser(token);
  if (!user) return NextResponse.json({ error: "Invalid session." }, { status: 401 });
  const { content } = await request.json();
  const clean = String(content || "").trim().slice(0, 1000);
  if (!clean) return NextResponse.json({ error: "Memory content is required." }, { status: 400 });
  const { data, error } = await supabase.from("memories").insert({ user_id: user.id, content: clean }).select("id,content,created_at").single();
  if (error) return NextResponse.json({ error: "Could not save memory." }, { status: 500 });
  return NextResponse.json({ memory: data });
}

export async function DELETE(request: NextRequest) {
  const token = (request.headers.get("authorization") || "").replace(/^Bearer /, "");
  if (!token) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const supabase = supabaseForUser(token);
  const { data: { user } } = await supabase.auth.getUser(token);
  if (!user) return NextResponse.json({ error: "Invalid session." }, { status: 401 });
  const id = request.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Memory id is required." }, { status: 400 });
  const { error } = await supabase.from("memories").delete().eq("id", id).eq("user_id", user.id);
  if (error) return NextResponse.json({ error: "Could not delete memory." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
