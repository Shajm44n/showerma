import { one, q } from "./db";

/** Reports are bucketed by Indian days and weeks. */
const TZ = "Asia/Kolkata";
const OPTED_IN = `NOT u."analyticsOptOut"`;

export async function overview() {
  const n = (x: unknown) => Number(x ?? 0);
  const row = await one<Record<string, string>>(
    `SELECT
       (SELECT count(*) FROM "User") AS users,
       (SELECT count(*) FROM "User" WHERE "createdAt" > now() - interval '7 days') AS new7,
       (SELECT count(*) FROM "User" WHERE profile IS NOT NULL) AS onboarded,
       (SELECT count(*) FROM "User" WHERE "analyticsOptOut") AS opted_out,
       (SELECT count(DISTINCT "userId") FROM "Event" WHERE "createdAt" > now() - interval '1 day') AS dau,
       (SELECT count(DISTINCT "userId") FROM "Event" WHERE "createdAt" > now() - interval '7 days') AS wau,
       (SELECT count(DISTINCT "userId") FROM "Event" WHERE "createdAt" > now() - interval '30 days') AS mau,
       (SELECT count(*) FROM "Meal" WHERE "eatenAt" > now() - interval '7 days') AS meals7,
       (SELECT count(*) FROM "ChatMessage" WHERE role = 'user' AND "createdAt" > now() - interval '7 days') AS coach7,
       (SELECT count(*) FROM "Event" WHERE name = 'api' AND "createdAt" > now() - interval '7 days') AS calls7,
       (SELECT count(*) FROM "Event" WHERE name = 'api' AND (props->>'status')::int >= 500 AND "createdAt" > now() - interval '7 days') AS errors7`,
  );
  const r = row ?? {};
  return {
    users: n(r.users), new7: n(r.new7), onboarded: n(r.onboarded), optedOut: n(r.opted_out),
    dau: n(r.dau), wau: n(r.wau), mau: n(r.mau), meals7: n(r.meals7), coach7: n(r.coach7), calls7: n(r.calls7), errors7: n(r.errors7),
  };
}

/** Active users (anyone with an event) per day for the last `days` days, oldest first, gaps filled. */
export async function dailyActive(days = 30) {
  const rows = await q<{ day: string; users: string; signups: string }>(
    `WITH d AS (
       SELECT generate_series((now() AT TIME ZONE '${TZ}')::date - ($1::int - 1), (now() AT TIME ZONE '${TZ}')::date, interval '1 day')::date AS day
     )
     SELECT to_char(d.day, 'YYYY-MM-DD') AS day,
       (SELECT count(DISTINCT "userId") FROM "Event" e WHERE (e."createdAt" AT TIME ZONE 'UTC' AT TIME ZONE '${TZ}')::date = d.day) AS users,
       (SELECT count(*) FROM "User" u WHERE (u."createdAt" AT TIME ZONE 'UTC' AT TIME ZONE '${TZ}')::date = d.day) AS signups
     FROM d ORDER BY d.day`,
    [days],
  );
  return rows.map((r) => ({ day: r.day, users: Number(r.users), signups: Number(r.signups) }));
}

export interface FeatureRow {
  key: string;
  kind: "api" | "action" | "view";
  events7: number;
  users7: number;
  events30: number;
  users30: number;
  errors30: number;
  p50ms: number | null;
}

/** Use of every feature: API routes, in-app actions and screens, last 7 and 30 days. */
export async function featureUsage(): Promise<FeatureRow[]> {
  const rows = await q<Record<string, string | null>>(
    `SELECT
       CASE WHEN name IN ('api', 'view') THEN path ELSE name END AS key,
       CASE WHEN name = 'api' THEN 'api' WHEN name = 'view' THEN 'view' ELSE 'action' END AS kind,
       count(*) FILTER (WHERE "createdAt" > now() - interval '7 days') AS events7,
       count(DISTINCT "userId") FILTER (WHERE "createdAt" > now() - interval '7 days') AS users7,
       count(*) AS events30,
       count(DISTINCT "userId") AS users30,
       count(*) FILTER (WHERE name = 'api' AND (props->>'status')::int >= 500) AS errors30,
       percentile_cont(0.5) WITHIN GROUP (ORDER BY (props->>'ms')::float) FILTER (WHERE name = 'api') AS p50
     FROM "Event"
     WHERE "createdAt" > now() - interval '30 days' AND name <> 'text'
     GROUP BY 1, 2
     ORDER BY users30 DESC, events30 DESC
     LIMIT 300`,
  );
  return rows.map((r) => ({
    key: r.key ?? "(unknown)",
    kind: r.kind as FeatureRow["kind"],
    events7: Number(r.events7),
    users7: Number(r.users7),
    events30: Number(r.events30),
    users30: Number(r.users30),
    errors30: Number(r.errors30),
    p50ms: r.p50 === null ? null : Math.round(Number(r.p50)),
  }));
}

/** Of the people who signed up in the last `days` days, how many reached each step. */
export async function funnel(days = 90) {
  const r = await one<Record<string, string>>(
    `WITH c AS (SELECT id, profile FROM "User" WHERE "createdAt" > now() - ($1::int * interval '1 day'))
     SELECT
       (SELECT count(*) FROM c) AS signed_up,
       (SELECT count(*) FROM c WHERE profile IS NOT NULL) AS onboarded,
       (SELECT count(*) FROM c WHERE EXISTS (SELECT 1 FROM "Meal" m WHERE m."userId" = c.id)) AS first_meal,
       (SELECT count(*) FROM c WHERE (SELECT count(DISTINCT (m."eatenAt" AT TIME ZONE 'UTC' AT TIME ZONE '${TZ}')::date) FROM "Meal" m WHERE m."userId" = c.id) >= 3) AS three_days,
       (SELECT count(*) FROM c WHERE EXISTS (SELECT 1 FROM "MealPlan" p WHERE p."userId" = c.id)) AS plan,
       (SELECT count(*) FROM c WHERE EXISTS (SELECT 1 FROM "ChatMessage" x WHERE x."userId" = c.id AND x.role = 'user')) AS coach`,
    [days],
  );
  const n = (k: string) => Number(r?.[k] ?? 0);
  return [
    { step: "Signed up", users: n("signed_up") },
    { step: "Finished profile", users: n("onboarded") },
    { step: "Logged a meal", users: n("first_meal") },
    { step: "Logged on 3+ days", users: n("three_days") },
    { step: "Created a meal plan", users: n("plan") },
    { step: "Talked to the coach", users: n("coach") },
  ];
}

/**
 * Weekly signup cohorts (last 8 weeks): share of each cohort active in week 0..7 after signing up.
 * Active = any recorded event or any meal eaten that week (meals cover the time before analytics).
 */
export async function cohorts() {
  const rows = await q<{ week: string; size: string; n: number | null; users: string }>(
    `WITH c AS (
       SELECT id, date_trunc('week', "createdAt" AT TIME ZONE 'UTC' AT TIME ZONE '${TZ}') AS week
       FROM "User" WHERE "createdAt" > now() - interval '8 weeks'
     ),
     act AS (
       SELECT "userId", "createdAt" AT TIME ZONE 'UTC' AT TIME ZONE '${TZ}' AS t FROM "Event" WHERE "userId" IS NOT NULL
       UNION ALL
       SELECT "userId", "eatenAt" AT TIME ZONE 'UTC' AT TIME ZONE '${TZ}' FROM "Meal"
     ),
     sizes AS (SELECT week, count(*) AS size FROM c GROUP BY week),
     hits AS (
       SELECT c.week, floor(extract(epoch FROM (a.t - c.week)) / 604800)::int AS n, count(DISTINCT c.id) AS users
       FROM c JOIN act a ON a."userId" = c.id AND a.t >= c.week
       GROUP BY 1, 2
     )
     SELECT to_char(s.week, 'YYYY-MM-DD') AS week, s.size, h.n, coalesce(h.users, 0) AS users
     FROM sizes s LEFT JOIN hits h ON h.week = s.week AND h.n BETWEEN 0 AND 7
     ORDER BY s.week DESC, h.n`,
  );
  const out = new Map<string, { week: string; size: number; weeks: (number | null)[] }>();
  for (const r of rows) {
    const c = out.get(r.week) ?? { week: r.week, size: Number(r.size), weeks: Array<number | null>(8).fill(null) };
    if (r.n !== null) c.weeks[r.n] = Number(r.users);
    out.set(r.week, c);
  }
  return [...out.values()];
}

export interface TextRow {
  at: string;
  userId: string | null;
  feature: string;
  text: string;
}

/** What people typed, newest first: feature inputs, coach messages and meal names (opted-in users only). */
export async function textFeed(opts: { feature?: string; search?: string; userId?: string; limit?: number; offset?: number }) {
  const params: unknown[] = [];
  const p = (v: unknown) => {
    params.push(v);
    return `$${params.length}`;
  };
  const where: string[] = [];
  if (opts.feature) where.push(`t.feature = ${p(opts.feature)}`);
  if (opts.search) where.push(`t.text ILIKE ${p(`%${opts.search.replace(/[%_\\]/g, (m) => `\\${m}`)}%`)}`);
  if (opts.userId) where.push(`t."userId" = ${p(opts.userId)}`);
  const sql = `
    WITH t AS (
      SELECT e."createdAt" AS at, e."userId", e.props->>'feature' AS feature, e.props->>'text' AS text
        FROM "Event" e JOIN "User" u ON u.id = e."userId" WHERE e.name = 'text' AND ${OPTED_IN}
      UNION ALL
      SELECT c."createdAt", c."userId", 'coach.message', c.content
        FROM "ChatMessage" c JOIN "User" u ON u.id = c."userId" WHERE c.role = 'user' AND ${OPTED_IN}
      UNION ALL
      SELECT m."eatenAt", m."userId", 'meal.title', m.title
        FROM "Meal" m JOIN "User" u ON u.id = m."userId" WHERE ${OPTED_IN}
    )
    SELECT to_char(t.at AT TIME ZONE 'UTC' AT TIME ZONE '${TZ}', 'YYYY-MM-DD HH24:MI') AS at, t."userId", t.feature, t.text
    FROM t ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
    ORDER BY t.at DESC
    LIMIT ${p(Math.min(opts.limit ?? 50, 200))} OFFSET ${p(Math.max(opts.offset ?? 0, 0))}`;
  return q<TextRow & QueryRow>(sql, params);
}
type QueryRow = Record<string, unknown>;

/** Most-used words in typed text over 30 days (a quick view of what people ask about). */
export async function topWords(limit = 30) {
  return q<{ word: string; n: string }>(
    `WITH t AS (
       SELECT e.props->>'text' AS text FROM "Event" e JOIN "User" u ON u.id = e."userId"
         WHERE e.name = 'text' AND ${OPTED_IN} AND e."createdAt" > now() - interval '30 days'
       UNION ALL
       SELECT c.content FROM "ChatMessage" c JOIN "User" u ON u.id = c."userId"
         WHERE c.role = 'user' AND ${OPTED_IN} AND c."createdAt" > now() - interval '30 days'
     )
     SELECT w AS word, count(*) AS n
     FROM t, regexp_split_to_table(lower(t.text), '[^[:alnum:]ഀ-ൿ]+') AS w
     WHERE length(w) >= 4 AND w !~ '^[0-9]+$'
       AND w NOT IN ('current','correction','from','user','with','that','this','have','what','your','about','there','some','just','only','also','were','will','would','should','could','they','them','then','than','when','which')
     GROUP BY w ORDER BY n DESC LIMIT $1`,
    [limit],
  );
}

export interface UserRow {
  id: string;
  joined: string;
  last_seen: string | null;
  goal: string | null;
  region: string | null;
  diet: string | null;
  language: string | null;
  opted_out: boolean;
  meals: string;
  events30: string;
}

export async function users(opts: { limit?: number; offset?: number; sort?: "recent" | "joined" | "meals" }) {
  const order = opts.sort === "joined" ? `u."createdAt" DESC` : opts.sort === "meals" ? `meals DESC` : `last_seen DESC NULLS LAST`;
  return q<UserRow>(
    `SELECT u.id,
       to_char(u."createdAt" AT TIME ZONE 'UTC' AT TIME ZONE '${TZ}', 'YYYY-MM-DD') AS joined,
       to_char((SELECT max("createdAt") FROM "Event" e WHERE e."userId" = u.id) AT TIME ZONE 'UTC' AT TIME ZONE '${TZ}', 'YYYY-MM-DD HH24:MI') AS last_seen,
       u.profile->>'goal' AS goal, u.profile->>'region' AS region, u.profile->>'dietType' AS diet, u.profile->>'language' AS language,
       u."analyticsOptOut" AS opted_out,
       (SELECT count(*) FROM "Meal" m WHERE m."userId" = u.id) AS meals,
       (SELECT count(*) FROM "Event" e WHERE e."userId" = u.id AND e."createdAt" > now() - interval '30 days') AS events30
     FROM "User" u
     ORDER BY ${order}
     LIMIT $1 OFFSET $2`,
    [Math.min(opts.limit ?? 50, 200), Math.max(opts.offset ?? 0, 0)],
  );
}

export async function userDetail(id: string) {
  const user = await one<{
    id: string; joined: string; opted_out: boolean; age: string | null; sex: string | null; goal: string | null;
    region: string | null; diet: string | null; language: string | null; activity: string | null;
    meals: string; plans: string; coach: string; weights: string; labs: string;
  }>(
    `SELECT u.id, to_char(u."createdAt", 'YYYY-MM-DD') AS joined, u."analyticsOptOut" AS opted_out,
       u.profile->>'age' AS age, u.profile->>'sex' AS sex, u.profile->>'goal' AS goal, u.profile->>'region' AS region,
       u.profile->>'dietType' AS diet, u.profile->>'language' AS language, u.profile->>'activityLevel' AS activity,
       (SELECT count(*) FROM "Meal" WHERE "userId" = u.id) AS meals,
       (SELECT count(*) FROM "MealPlan" WHERE "userId" = u.id) AS plans,
       (SELECT count(*) FROM "ChatMessage" WHERE "userId" = u.id AND role = 'user') AS coach,
       (SELECT count(*) FROM "WeightEntry" WHERE "userId" = u.id) AS weights,
       (SELECT count(*) FROM "LabReport" WHERE "userId" = u.id) AS labs
     FROM "User" u WHERE u.id = $1`,
    [id],
  );
  if (!user) return null;
  const events = user.opted_out
    ? []
    : await q<{ at: string; name: string; path: string | null; props: Record<string, unknown> | null }>(
        `SELECT to_char("createdAt" AT TIME ZONE 'UTC' AT TIME ZONE '${TZ}', 'YYYY-MM-DD HH24:MI:SS') AS at, name, path, props
         FROM "Event" WHERE "userId" = $1 ORDER BY "createdAt" DESC LIMIT 200`,
        [id],
      );
  return { user, events };
}

export async function auditLog(limit = 200) {
  return q<{ at: string; admin: string; action: string; target: string | null }>(
    `SELECT to_char("createdAt" AT TIME ZONE 'UTC' AT TIME ZONE '${TZ}', 'YYYY-MM-DD HH24:MI:SS') AS at, admin, action, target
     FROM "AdminAudit" ORDER BY "createdAt" DESC LIMIT $1`,
    [limit],
  );
}

/** API errors in the last 7 days, by route. */
export async function errors() {
  return q<{ path: string; status: string; n: string; last: string }>(
    `SELECT path, props->>'status' AS status, count(*) AS n,
       to_char(max("createdAt") AT TIME ZONE 'UTC' AT TIME ZONE '${TZ}', 'YYYY-MM-DD HH24:MI') AS last
     FROM "Event" WHERE name = 'api' AND (props->>'status')::int >= 400 AND "createdAt" > now() - interval '7 days'
     GROUP BY 1, 2 ORDER BY n DESC LIMIT 50`,
  );
}
