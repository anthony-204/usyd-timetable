import type { IncomingMessage, ServerResponse } from "node:http";

// Sydney Timetable publishes separate feeds for odd and even years.
async function fetchUsydSubjects(year: number, search: string) {
  const origin =
    "https://timetable.sydney.edu.au/" + (year % 2 ? "odd" : "even");
  const response = await fetch(origin + "/rest/timetable/subjects", {
    method: "POST",
    headers: { Referer: origin + "/timetable/" },
    body: new URLSearchParams({ "search-term": search }),
    signal: AbortSignal.timeout(11000),
  });
  if (!response.ok)
    throw new Error("Sydney Timetable returned " + response.status);
  const subjects = (await response.json()) as Record<
    string,
    Record<string, unknown>
  >;
  // Only forward fields used by the planner. The full feed includes staff contact details.
  return Object.fromEntries(
    Object.entries(subjects).map(([key, s]) => [
      key,
      {
        subject_code: s.subject_code,
        callista_code: s.callista_code,
        description: s.description,
        semester: s.semester,
        activities: Object.fromEntries(
          Object.entries(
            (s.activities as Record<string, Record<string, unknown>>) ?? {},
          ).map(([id, a]) => [
            id,
            Object.fromEntries(
              [
                "activity_code",
                "activity_group_code",
                "day_of_week",
                "start_time",
                "duration",
                "location",
                "selectable",
                "activitiesDays",
                "week_pattern",
                "start_date",
              ].map((k) => [k, a[k]]),
            ),
          ]),
        ),
      },
    ]),
  );
}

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
