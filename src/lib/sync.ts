import { mergeStates, sameState } from "@/lib/merge";
import { normalizeState } from "@/lib/migrate";
import { getSupabase } from "@/lib/supabase";
import { todayISO } from "@/lib/dates";
import type { AppState } from "@/lib/types";

export type SyncOutcome =
  | { ok: true; state: AppState; mode: "local" | "synced" }
  | { ok: false; state: AppState; message: string };

async function writeRemote(userId: string, state: AppState, expectedUpdatedAt?: string): Promise<boolean> {
  const supabase = getSupabase();
  if (!supabase) return false;
  const payload = { user_id: userId, state, updated_at: new Date().toISOString() };
  if (!expectedUpdatedAt) {
    const { error } = await supabase.from("saves").insert(payload);
    return !error;
  }
  const { data, error } = await supabase
    .from("saves")
    .update({ state, updated_at: payload.updated_at })
    .eq("user_id", userId)
    .eq("updated_at", expectedUpdatedAt)
    .select("user_id")
    .maybeSingle();
  if (error) throw error;
  return Boolean(data);
}

export async function syncState(local: AppState): Promise<SyncOutcome> {
  const supabase = getSupabase();
  if (!supabase) return { ok: true, state: local, mode: "local" };
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) return { ok: false, state: local, message: sessionError.message };
  const session = sessionData.session;
  if (!session) return { ok: true, state: local, mode: "local" };
  const userId = session.user.id;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const { data, error } = await supabase
      .from("saves")
      .select("state, updated_at")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) return { ok: false, state: local, message: error.message };
    if (!data) {
      const inserted = await writeRemote(userId, local);
      if (inserted) return { ok: true, state: local, mode: "synced" };
      continue;
    }
    const remote = normalizeState(data.state, todayISO());
    const merged = mergeStates(local, remote);
    if (sameState(merged, remote)) {
      return { ok: true, state: sameState(merged, local) ? local : merged, mode: "synced" };
    }
    const wrote = await writeRemote(userId, merged, data.updated_at as string);
    if (wrote) return { ok: true, state: merged, mode: "synced" };
  }
  return { ok: false, state: local, message: "Le coffre a été modifié en même temps. Réessaie." };
}

export async function pushOverwrite(local: AppState): Promise<SyncOutcome> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, state: local, message: "Supabase n'est pas configuré." };
  const { data: sessionData } = await supabase.auth.getSession();
  const session = sessionData.session;
  if (!session) return { ok: false, state: local, message: "Connecte-toi d'abord." };
  const { error } = await supabase.from("saves").upsert({
    user_id: session.user.id,
    state: local,
    updated_at: new Date().toISOString(),
  });
  if (error) return { ok: false, state: local, message: error.message };
  return { ok: true, state: local, mode: "synced" };
}

export async function pullOverwrite(local: AppState): Promise<SyncOutcome> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, state: local, message: "Supabase n'est pas configuré." };
  const { data: sessionData } = await supabase.auth.getSession();
  const session = sessionData.session;
  if (!session) return { ok: false, state: local, message: "Connecte-toi d'abord." };
  const { data, error } = await supabase
    .from("saves")
    .select("state")
    .eq("user_id", session.user.id)
    .maybeSingle();
  if (error) return { ok: false, state: local, message: error.message };
  if (!data) return { ok: false, state: local, message: "Aucune sauvegarde distante pour ce compte." };
  return { ok: true, state: normalizeState(data.state, todayISO()), mode: "synced" };
}
