import { NextRequest, NextResponse } from "next/server";
import { extractText, getDocumentProxy } from "unpdf";
import { chunkText, embedChunks, MAX_CHUNKS } from "@/lib/documents";
import { supabaseForUser } from "@/lib/supabase";

export const runtime = "nodejs";
export const maxDuration = 60;

// Vercel rejects request bodies over 4.5 MB.
const MAX_BYTES = 4 * 1024 * 1024;
const MAX_DOCUMENTS = 50;

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

async function signedIn(request: NextRequest) {
  const token = (request.headers.get("authorization") || "").replace(/^Bearer /, "");
  if (!token) return null;
  const supabase = supabaseForUser(token);
  const { data: { user } } = await supabase.auth.getUser(token);
  return user ? { supabase, user } : null;
}

export async function GET(request: NextRequest) {
  const auth = await signedIn(request);
  if (!auth) return fail("Sign in required.", 401);
  const { data, error } = await auth.supabase.from("documents").select("id,name,chunk_count,created_at")
    .eq("user_id", auth.user.id).order("created_at", { ascending: false }).limit(MAX_DOCUMENTS);
  if (error) return fail("Could not load documents. Has supabase/documents.sql been run?", 500);
  return NextResponse.json({ documents: data });
}

export async function POST(request: NextRequest) {
  const auth = await signedIn(request);
  if (!auth) return fail("Sign in required.", 401);
  if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) return fail("Documents need a Gemini API key.", 503);
  const { supabase, user } = auth;

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return fail("Choose a file to upload.", 400);
  if (file.size > MAX_BYTES) return fail("Files can be up to 4 MB.", 413);
  const name = file.name.slice(0, 200);
  const kind = name.toLowerCase().split(".").pop();
  if (!["pdf", "txt", "md", "csv"].includes(kind || "")) return fail("Upload a PDF, TXT, MD or CSV file.", 415);

  const { count } = await supabase.from("documents").select("id", { count: "exact", head: true }).eq("user_id", user.id);
  if ((count || 0) >= MAX_DOCUMENTS) return fail(`You can keep up to ${MAX_DOCUMENTS} documents. Delete one first.`, 409);

  let text: string;
  try {
    if (kind === "pdf") {
      const pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()));
      text = (await extractText(pdf, { mergePages: true })).text;
    } else {
      text = await file.text();
    }
  } catch {
    return fail("That file could not be read.", 422);
  }

  const chunks = chunkText(text);
  if (!chunks.length) return fail("No text found. Scanned or image-only PDFs aren't supported.", 422);
  if (chunks.length > MAX_CHUNKS) return fail("That document is too long. Split it into smaller files.", 413);

  let embeddings: number[][];
  try {
    embeddings = await embedChunks(name, chunks);
  } catch (error) {
    console.error("Embedding failed:", error instanceof Error ? error.message : error);
    return fail("Gemini could not process the document. You may have reached the free limit; try again shortly.", 502);
  }

  const { data: document, error } = await supabase.from("documents")
    .insert({ user_id: user.id, name, chunk_count: chunks.length }).select("id,name,chunk_count,created_at").single();
  if (error || !document) return fail("Could not save the document. Has supabase/documents.sql been run?", 500);

  const { error: chunkError } = await supabase.from("document_chunks").insert(
    chunks.map((content, i) => ({ document_id: document.id, user_id: user.id, content, embedding: JSON.stringify(embeddings[i]) }))
  );
  if (chunkError) {
    await supabase.from("documents").delete().eq("id", document.id);
    return fail("Could not save the document.", 500);
  }
  return NextResponse.json({ document });
}

export async function DELETE(request: NextRequest) {
  const auth = await signedIn(request);
  if (!auth) return fail("Sign in required.", 401);
  const id = request.nextUrl.searchParams.get("id");
  if (!id) return fail("Document id is required.", 400);
  // Its passages are removed with it (on delete cascade).
  const { error } = await auth.supabase.from("documents").delete().eq("id", id).eq("user_id", auth.user.id);
  if (error) return fail("Could not delete the document.", 500);
  return NextResponse.json({ ok: true });
}
