import type { Config } from "@netlify/functions";
import { and, eq, ne } from "drizzle-orm";
import { currentUser } from "../../db/auth.js";
import { db } from "../../db/index.js";
import { users } from "../../db/schema.js";

// Lists everyone else on the marketplace so a buyer can pick a seller to chat
// with (and vice-versa). Only public profile fields are returned.
export default async () => {
  const me = await currentUser();
  if (!me) {
    return Response.json({ error: "Not signed in" }, { status: 401 });
  }

  const people = await db
    .select({
      id: users.id,
      name: users.name,
      role: users.role,
      avatar: users.avatar,
    })
    .from(users)
    .where(and(ne(users.id, me.id), eq(users.isActive, true)))
    .orderBy(users.name);

  return Response.json(people);
};

export const config: Config = { path: "/api/users" };
