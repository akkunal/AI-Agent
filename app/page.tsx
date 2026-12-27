"use client";
import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./client";
import Login from "./components/Login";
import Workspace from "./components/Workspace";

export default function Home() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => listener.subscription.unsubscribe();
  }, []);

  if (!ready) return null;
  // Keyed by user, so signing out throws away that account's chats and memories.
  return session ? <Workspace key={session.user.id} email={session.user.email || ""} /> : <Login />;
}
