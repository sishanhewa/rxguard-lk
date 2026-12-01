import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import { OutletInfo, UserProfile } from "./types";

export async function getWorkspaceContext(): Promise<{
  profile: UserProfile;
  outlet: OutletInfo;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) {
    redirect("/login?error=profile_missing");
  }

  const { data: outlet } = await supabase
    .from("outlets")
    .select("*")
    .eq("id", profile.outlet_id)
    .maybeSingle();

  return {
    profile: profile as UserProfile,
    outlet: (outlet ?? {
      id: profile.outlet_id,
      code: "NEG-01",
      name: "Negombo Central Pharmacy",
      location: "Main Street, Negombo",
      currency: "LKR",
      timezone: "Asia/Colombo",
      opening_float: 10000,
    }) as OutletInfo,
  };
}
