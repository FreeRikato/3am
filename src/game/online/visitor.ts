import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";

const COOKIE = "visitor";
const COOKIE_RULES = `Path=/; Max-Age=${365 * 24 * 60 * 60}; HttpOnly; Secure; SameSite=Strict`;

export function visitOf(request: Request) {
  const sent = request.headers.get("cookie")?.split(/; */).find((one) => one.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  const known = z.uuid().safeParse(sent);
  const visitor = known.success ? known.data : randomUUID();
  return { visitor, cookie: `${COOKIE}=${visitor}; ${COOKIE_RULES}` };
}
