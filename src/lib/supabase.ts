import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null | undefined;

export function supabaseConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

export function getSupabase(): SupabaseClient | null {
  if (typeof window === "undefined") return null;
  if (client !== undefined) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    client = null;
    return null;
  }
  client = createClient(url, key, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  return client;
}

export function frenchAuthError(message: string): string {
  const text = message.toLowerCase();
  if (text.includes("not confirmed") || text.includes("email_not_confirmed")) {
    return "Cet email n'est pas encore confirmé. Ouvre le message reçu, clique le lien, puis réessaie de te connecter.";
  }
  if (text.includes("rate limit") || text.includes("too many") || text.includes("over_email_send_rate_limit")) {
    return "Trop d'emails envoyés d'un coup. Réessaie dans une minute, puis clique le lien de confirmation.";
  }
  if (text.includes("invalid login") || text.includes("invalid credentials")) {
    return "Email ou mot de passe incorrect.";
  }
  if (text.includes("already registered") || text.includes("already been registered")) {
    return "Un compte existe déjà avec cet email. Connecte-toi.";
  }
  if (text.includes("password")) return "Le mot de passe doit contenir au moins 6 caractères.";
  if (text.includes("invalid") && text.includes("email")) return "Adresse email invalide.";
  if (text.includes("network") || text.includes("fetch") || text.includes("failed")) {
    return "Pas de réseau. Les données restent sur cet appareil et partiront plus tard.";
  }
  return "Le coffre n'a pas répondu. Réessaie dans un instant.";
}
