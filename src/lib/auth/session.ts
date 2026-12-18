import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";

export type Profile = Database["bloom"]["Tables"]["profiles"]["Row"];
export type Household = Database["bloom"]["Tables"]["households"]["Row"];

// Verified identity from the JWT (getClaims validates the signature; never trust getSession on the server).
export const getAuthUser = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  return { id: claims.sub, email: typeof claims.email === "string" ? claims.email : "" };
});

export const getProfile = cache(async (): Promise<Profile | null> => {
  const user = await getAuthUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  return data;
});

// For pages that need a household member. Signed-out → /login; signed-in without household → /welcome.
// One query fetches the profile and its household together (one round trip, not two), once per request.
const loadMember = cache(async (): Promise<{ profile: Profile; household: Household } | null> => {
  const user = await getAuthUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("*, household:households(*)").eq("id", user.id).maybeSingle();
  if (!data) return null;
  const { household, ...profile } = data as Profile & { household: Household | null };
  return household ? { profile: profile as Profile, household } : null;
});

// The member without redirecting (for the layout, which also wraps pages for people without a household).
export const getMember = loadMember;

export async function requireMember(): Promise<{ profile: Profile; household: Household }> {
  const user = await getAuthUser();
  if (!user) redirect("/login");
  const member = await loadMember();
  if (!member) redirect("/welcome");
  return member;
}

export async function requireUser() {
  const user = await getAuthUser();
  if (!user) redirect("/login");
  return user;
}
