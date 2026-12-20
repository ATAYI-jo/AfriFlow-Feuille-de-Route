import { createClient } from "npm:@supabase/supabase-js@2.49.10";
import { needsSecondFactor } from "../_shared/second-factor.ts";
import { createTestHandler } from "./checkout.ts";

Deno.serve(createTestHandler({
  key: () => Deno.env.get("AFRIFLOW_SASPAY_SANDBOX_KEY"),
  auth: async (jwt) => {
    const service = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: { user }, error } = await service.auth.getUser(jwt);
    if (error || !user?.email || !user.email_confirmed_at) return { status: 401 };
    if (needsSecondFactor(user.factors, jwt)) return { status: 403 };
    const admin = await service.from("afriflow_admins").select("email")
      .eq("email", user.email.toLowerCase()).maybeSingle();
    if (admin.error || !admin.data) return { status: 403 };
    return { status: 200, id: user.id };
  },
}));
