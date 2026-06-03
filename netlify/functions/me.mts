import type { Config } from "@netlify/functions";
import { syncUser, publicUser } from "../../db/auth.js";

// Returns the signed-in user's profile, creating/refreshing their row on the
// way. The browser calls this right after login so the rest of the app always
// has a synced profile to work with.
export default async () => {
  const me = await syncUser();
  if (!me) {
    return Response.json({ error: "Not signed in" }, { status: 401 });
  }
  return Response.json(publicUser(me));
};

export const config: Config = { path: "/api/me" };
