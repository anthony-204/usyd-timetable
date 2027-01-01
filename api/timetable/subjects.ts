import type { IncomingMessage, ServerResponse } from "node:http";
import { fetchUsydSubjects } from "../../client/usydFetch";

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json");
  if (req.method !== "GET") {
    res.writeHead(405).end();
    return;
  }
  const params = new URL(req.url || "/", "http://localhost").searchParams;
  const search = params.get("search") || "";
  const year = params.get("year") || String(new Date().getFullYear());
  if (search.length > 120 || !/^20\d{2}$/.test(year)) {
    res.writeHead(400).end();
    return;
  }
  try {
    const subjects = await fetchUsydSubjects(Number(year), search);
    res.end(JSON.stringify({ subjects }));
  } catch {
    res
      .writeHead(502)
      .end(JSON.stringify({ error: "Sydney Timetable is unavailable" }));
  }
}
