import type { Config } from "@netlify/functions";
import { and, asc, eq, or } from "drizzle-orm";
import { currentUser, syncUser } from "../../db/auth.js";
import { db } from "../../db/index.js";
import { messages, users } from "../../db/schema.js";

// GET  /api/messages?with=<userId>  -> the conversation between the signed-in
//                                       user and <userId>, oldest first.
// POST /api/messages  { to, content } -> send a message to another user.
export default async (req: Request) => {
  if (req.method === "GET") {
    const me = await currentUser();
    if (!me) return Response.json({ error: "Not signed in" }, { status: 401 });

    const other = new URL(req.url).searchParams.get("with");
    if (!other) {
      return Response.json({ error: "Missing 'with' parameter" }, { status: 400 });
    }

    const conversation = await db
      .select()
      .from(messages)
      .where(
        or(
          and(eq(messages.fromId, me.id), eq(messages.toId, other)),
          and(eq(messages.fromId, other), eq(messages.toId, me.id)),
        ),
      )
      .orderBy(asc(messages.createdAt));

    // Mark messages addressed to me from this person as read.
    await db
      .update(messages)
      .set({ isRead: true })
      .where(
        and(
          eq(messages.toId, me.id),
          eq(messages.fromId, other),
          eq(messages.isRead, false),
        ),
      );

    return Response.json(conversation);
  }

  if (req.method === "POST") {
    // syncUser both authenticates and guarantees the sender row exists, so the
    // message foreign key can never fail.
    const me = await syncUser();
    if (!me) return Response.json({ error: "Not signed in" }, { status: 401 });

    let body: { to?: string; content?: string };
    try {
      body = await req.json();
    } catch {
      return Response.json({ error: "Invalid JSON" }, { status: 400 });
    }

    const to = (body.to ?? "").trim();
    const content = (body.content ?? "").trim();
    if (!to || !content) {
      return Response.json(
        { error: "Both 'to' and 'content' are required" },
        { status: 400 },
      );
    }
    if (to === me.id) {
      return Response.json({ error: "You cannot message yourself" }, { status: 400 });
    }

    const [recipient] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, to));
    if (!recipient) {
      return Response.json({ error: "Recipient not found" }, { status: 404 });
    }

    const [sent] = await db
      .insert(messages)
      .values({ fromId: me.id, toId: to, content })
      .returning();

    return Response.json(sent, { status: 201 });
  }

  return Response.json({ error: "Method not allowed" }, { status: 405 });
};

export const config: Config = { path: "/api/messages" };
