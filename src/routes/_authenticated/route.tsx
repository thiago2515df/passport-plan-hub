import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { bunnyIdentity, bunnyNative } from "@/lib/bunny-native-access";
import { supabase } from "@/integrations/supabase/client";
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    if (bunnyNative) {
      const user = await bunnyIdentity();
      if (!user) throw redirect({ to: "/auth" });
      return { user };
    }
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
    return { user: data.user };
  },
  component: () => <Outlet />,
});