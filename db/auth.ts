import { getUser } from "@netlify/identity";
import { eq } from "drizzle-orm";
import { db } from "./index.js";
import { users } from "./schema.js";

/**
 * Resolve the Netlify Identity user for the current request, then make sure a
 * matching row exists in the `users` table. Every signed-in person maps to one
 * row, which is what the message foreign keys depend on.
 *
 * Returns the stored profile, or `null` when the request is not authenticated.
 */
export async function syncUser() {
  const authUser = await getUser();
  if (!authUser) return null;

  const email = authUser.email ?? "";
  const meta = (authUser.userMetadata ?? {}) as Record<string, unknown>;
  const name = String(
    authUser.name ||
      meta.full_name ||
      meta.name ||
      (email ? email.split("@")[0] : "User"),
  );
  // Role is chosen at signup and kept in user metadata. Only "buyer" and
  // "seller" can be self-selected; anything else falls back to "buyer".
  const role = String(meta.role ?? "buyer").toLowerCase() === "seller"
    ? "seller"
    : "buyer";

  const [row] = await db
    .insert(users)
    .values({ id: authUser.id, email, name, role })
    // On return visits keep the profile fresh but never downgrade a role that
    // was changed later (e.g. promoted to admin) directly in the database.
    .onConflictDoUpdate({ target: users.id, set: { email, name } })
    .returning();

  return row;
}

/** Lightweight auth check that does not touch the database. */
export async function currentUser() {
  return getUser();
}

/** Shape sent to the browser — never leak internal-only columns. */
export function publicUser(row: typeof users.$inferSelect) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    avatar: row.avatar,
  };
}

export { users, db, eq };
