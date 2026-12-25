// @ts-nocheck
export const config = { api: { bodyParser: false } };
import express from "express";
import multer from "multer";
import { parse } from "csv-parse/sync";
import { Pool } from "pg";
import { indexAtlasRoutes, pirepUrl, withAtlasAircraft, durationMinutes, dateRange, mondayOf, weeklyEmbeds, paginateEmbeds } from "../lib/atlas-board/index.cjs";

const app = express();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 4 * 1024 * 1024 } });
const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;
const pool = new Pool({ connectionString, ssl: process.env.NODE_ENV === "production" ? { rejectUnauthorized: false } : undefined });

let schemaReady: Promise<void> | undefined;
function ensureSchema() {
  if (!schemaReady) {
    schemaReady = (async () => {
      await pool.query(`CREATE TABLE IF NOT EXISTS routes (
        id SERIAL PRIMARY KEY, origin TEXT NOT NULL, origin_city TEXT, origin_flag TEXT,
        destination TEXT NOT NULL, destination_city TEXT, destination_flag TEXT,
        airline TEXT, airline_emoji TEXT, flight_number TEXT, aircraft TEXT, duration TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`);
      await pool.query(`CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)`);
      await pool.query(`CREATE TABLE IF NOT EXISTS daily_route_plans (date TEXT PRIMARY KEY, signature TEXT NOT NULL, routes JSONB NOT NULL, posted BOOLEAN NOT NULL DEFAULT FALSE)`);
    })();
  }
  return schemaReady;
}

function csvValue(row: Record<string, string>, ...names: string[]) {
  for (const name of names) {
    const value = row[name]?.trim();
    if (value) return value;
  }
  return null;
}

app.use(express.json());

app.get("/api/healthz", (_req, res) => res.json({ status: "ok" }));

app.get("/api/routes", async (_req, res) => {
  try {
    await ensureSchema();
    const result = await pool.query(`SELECT id, origin, origin_city AS "originCity", origin_flag AS "originFlag", destination, destination_city AS "destinationCity", destination_flag AS "destinationFlag", airline, airline_emoji AS "airlineEmoji", flight_number AS "flightNumber", aircraft, duration, created_at AS "createdAt" FROM routes ORDER BY id DESC`);
    res.json({ routes: result.rows, total: result.rows.length });
  } catch (error) {
    res.status(500).json({ error: "Could not load routes. Add DATABASE_URL in Vercel settings." });
  }
});

app.get("/api/airlines", async (_req, res) => {
  try {
    await ensureSchema();
    const result = await pool.query(`SELECT DISTINCT ON (airline) airline, airline_emoji AS "airlineEmoji" FROM routes WHERE airline IS NOT NULL AND airline <> '' ORDER BY airline, created_at DESC`);
    // United can be used for one-time codeshares even when it has no permanent
    // route in the database yet.
    const airlines = [...result.rows];
    if (!airlines.some((item: any) => item.airline === "United Airlines")) airlines.push({ airline: "United Airlines", airlineEmoji: "unitedtail" });
    airlines.sort((a: any, b: any) => a.airline.localeCompare(b.airline));
    res.json({ airlines });
  } catch { res.status(500).json({ error: "Could not load airline options." }); }
});

app.post("/api/upload", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "Choose a CSV file first." });
    await ensureSchema();
    const rows = parse(req.file.buffer, { columns: true, skip_empty_lines: true, trim: true }) as Record<string, string>[];
    const values = rows.map((row) => ({
      origin: csvValue(row, "origin", "Origin", "ORIGIN")?.toUpperCase(),
      originCity: csvValue(row, "origin_city", "originCity", "Origin City"),
      originFlag: csvValue(row, "origin_flag", "originFlag", "Origin Flag"),
      destination: csvValue(row, "destination", "Destination", "DESTINATION")?.toUpperCase(),
      destinationCity: csvValue(row, "destination_city", "destinationCity", "Destination City"),
      destinationFlag: csvValue(row, "destination_flag", "destinationFlag", "Destination Flag"),
      airline: csvValue(row, "airline", "Airline"), airlineEmoji: csvValue(row, "airline_emoji", "airlineEmoji", "Airline Emoji"),
      flightNumber: csvValue(row, "flight_number", "flightNumber", "Flight Number"), aircraft: csvValue(row, "aircraft", "Aircraft"), duration: csvValue(row, "duration", "Duration"),
    })).filter((route) => route.origin && route.destination);
    if (!values.length) return res.status(400).json({ error: "CSV needs origin and destination columns." });
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      for (const route of values) {
        await client.query(`INSERT INTO routes (origin, origin_city, origin_flag, destination, destination_city, destination_flag, airline, airline_emoji, flight_number, aircraft, duration) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`, [route.origin, route.originCity, route.originFlag, route.destination, route.destinationCity, route.destinationFlag, route.airline, route.airlineEmoji, route.flightNumber, route.aircraft, route.duration]);
      }
      await client.query("COMMIT");
    } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
    res.json({ message: `Successfully imported ${values.length} routes.`, count: values.length });
  } catch (error) {
    res.status(500).json({ error: "Could not import the CSV. Check DATABASE_URL and try again." });
  }
});

app.delete("/api/routes", async (_req, res) => {
  try { await ensureSchema(); await pool.query("DELETE FROM routes"); res.json({ message: "All routes deleted." }); }
  catch { res.status(500).json({ error: "Could not delete routes." }); }
});

app.patch("/api/routes/:id", async (req, res) => {
  const id = Number(req.params.id);
  const columns: Record<string, string> = { origin: "origin", originCity: "origin_city", originFlag: "origin_flag", destination: "destination", destinationCity: "destination_city", destinationFlag: "destination_flag", airline: "airline", airlineEmoji: "airline_emoji", flightNumber: "flight_number", aircraft: "aircraft", duration: "duration" };
  const updates = Object.entries(columns).filter(([key]) => key in req.body);
  if (!Number.isInteger(id) || !updates.length) return res.status(400).json({ error: "Invalid route update." });
  try {
    await ensureSchema();
    const result = await pool.query(`UPDATE routes SET ${updates.map(([, column], index) => `${column} = $${index + 1}`).join(", ")} WHERE id = $${updates.length + 1} RETURNING id, origin, origin_city AS "originCity", origin_flag AS "originFlag", destination, destination_city AS "destinationCity", destination_flag AS "destinationFlag", airline, airline_emoji AS "airlineEmoji", flight_number AS "flightNumber", aircraft, duration, created_at AS "createdAt"`, [...updates.map(([key]) => req.body[key] === "" ? null : req.body[key]), id]);
    if (!result.rows[0]) return res.status(404).json({ error: "Route not found." });
    res.json({ route: result.rows[0] });
  } catch { res.status(500).json({ error: "Could not update route." }); }
});

app.get("/api/airports", async (_req, res) => {
  try { await ensureSchema(); const result = await pool.query("SELECT value FROM settings WHERE key = 'featured_airports'"); const airports = result.rows[0] ? JSON.parse(result.rows[0].value) : []; res.json({ airports: Array.isArray(airports) ? airports : [] }); }
  catch { res.status(500).json({ error: "Could not load airports." }); }
});

app.post("/api/airports", async (req, res) => {
  const codes = String(req.body?.codes ?? req.body?.code ?? "").split(/[\s,]+/).map((code) => code.trim().toUpperCase()).filter(Boolean);
  if (!codes.length) return res.status(400).json({ error: "At least one airport code is required." });
  try { await ensureSchema(); const result = await pool.query("SELECT value FROM settings WHERE key = 'featured_airports'"); const airports = result.rows[0] ? JSON.parse(result.rows[0].value) : []; const current = Array.isArray(airports) ? airports : []; const added = codes.filter((code) => !current.includes(code)); const existing = codes.filter((code) => current.includes(code)); const next = [...new Set([...current, ...added])].sort(); await pool.query("INSERT INTO settings (key, value) VALUES ('featured_airports', $1) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value", [JSON.stringify(next)]); res.json({ added, existing, airports: next }); }
  catch { res.status(500).json({ error: "Could not save airports." }); }
});

app.delete("/api/airports/:code", async (req, res) => {
  const code = req.params.code?.trim().toUpperCase();
  try { await ensureSchema(); const result = await pool.query("SELECT value FROM settings WHERE key = 'featured_airports'"); const current = result.rows[0] ? JSON.parse(result.rows[0].value) : []; if (!Array.isArray(current) || !current.includes(code)) return res.status(404).json({ error: "Airport not found." }); const airports = current.filter((airport: string) => airport !== code); await pool.query("INSERT INTO settings (key, value) VALUES ('featured_airports', $1) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value", [JSON.stringify(airports)]); res.json({ removed: code, airports }); }
  catch { res.status(500).json({ error: "Could not remove airport." }); }
});

function flagToEmoji(value: string) {
  const match = value.match(/^flag_([a-z]{2})$/i);
  if (!match) return value;
  return [...match[1].toUpperCase()].map((letter) => String.fromCodePoint(0x1f1e6 + letter.charCodeAt(0) - 65)).join("");
}

async function sendDiscordMessage(message: string, options: any = {}) {
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!token) throw new Error("DISCORD_BOT_TOKEN is not configured in Vercel.");
  await ensureSchema();
  const stored = await pool.query("SELECT value FROM settings WHERE key = 'schedule_channel_id'");
  const channelId = options.testChannel === true ? "1237046573666402324" : (process.env.DISCORD_CHANNEL_ID || stored.rows[0]?.value);
  if (!channelId) throw new Error("No Discord schedule channel is configured.");
  const headers = { Authorization: `Bot ${token}`, "Content-Type": "application/json" };
  let content = message.replace(/\bflag_[a-z]{2}\b/gi, flagToEmoji);
  try {
    const channel = await fetch(`https://discord.com/api/v10/channels/${channelId}`, { headers });
    const guildId = channel.ok ? (await channel.json()).guild_id : undefined;
    if (guildId) {
      const emojisResponse = await fetch(`https://discord.com/api/v10/guilds/${guildId}/emojis`, { headers });
      if (emojisResponse.ok) {
        const emojis = await emojisResponse.json();
        const byName = new Map(emojis.map((emoji: any) => [emoji.name, emoji]));
        content = content.replace(/:([A-Za-z0-9_]+):/g, (raw, name) => {
          const emoji = byName.get(name);
          return emoji ? `<${emoji.animated ? "a" : ""}:${emoji.name}:${emoji.id}>` : raw;
        });
      }
    }
  } catch { /* Sending still works even if the emoji lookup is unavailable. */ }
  const target = options.messageId ? `/messages/${options.messageId}` : "/messages";
  const embeds = options.embeds?.map((embed: any) => ({ ...embed, description: embed.description.replace(/\bflag_[a-z]{2}\b/gi, flagToEmoji) }));
  const response = await fetch(`https://discord.com/api/v10/channels/${channelId}${target}`, {
    method: options.messageId ? "PATCH" : "POST", headers, body: JSON.stringify({ content, ...(embeds ? { embeds } : {}), ...(options.noPing ? { allowed_mentions: { parse: [] } } : {}) }),
  });
  if (!response.ok) {
    const detail = await response.text();
    const error: any = new Error(`Discord rejected the message (${response.status}): ${detail}`);
    error.status = response.status;
    throw error;
  }
  return { ...(await response.json()), channelId };
}

app.post("/api/send-message", async (req, res) => {
  const message = String(req.body?.message ?? "").trim();
  if (!message) return res.status(400).json({ error: "message is required" });
  try {
    await sendDiscordMessage(message);
    res.json({ message: "Message sent" });
  } catch (error) {
    res.status(503).json({ error: error instanceof Error ? error.message : "Could not send the Discord message." });
  }
});

app.get("/api/schedule", async (_req, res) => {
  try {
    await ensureSchema();
    const stored = await pool.query("SELECT value FROM settings WHERE key = 'airport_schedule'");
    const schedule = stored.rows[0] ? JSON.parse(stored.rows[0].value) : {};
    res.json({ schedule: schedule && typeof schedule === "object" ? schedule : {} });
  } catch { res.status(500).json({ error: "Could not load the airport schedule." }); }
});

app.post("/api/schedule", async (req, res) => {
  const date = String(req.body?.date ?? "");
  const codes = String(req.body?.codes ?? "").split(/[\s,]+/).map((code) => code.trim().toUpperCase()).filter(Boolean);
  const routeCount = Math.min(20, Math.max(1, Number(req.body?.routeCount) || 4));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !codes.length) return res.status(400).json({ error: "Choose a date and at least one airport." });
  try {
    await ensureSchema();
    const stored = await pool.query("SELECT value FROM settings WHERE key = 'airport_schedule'");
    const schedule = stored.rows[0] ? JSON.parse(stored.rows[0].value) : {};
    const next = schedule && typeof schedule === "object" ? schedule : {};
    const previous = next[date];
    next[date] = { airports: [...new Set(codes)].sort(), routeCount, customRoutes: Array.isArray(previous?.customRoutes) ? previous.customRoutes : [] };
    await pool.query("INSERT INTO settings (key, value) VALUES ('airport_schedule', $1) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value", [JSON.stringify(next)]);
    const boardWarning = await updateExistingBoard();
    res.json({ boardWarning, date, airports: next[date].airports, routeCount, schedule: next });
  } catch { res.status(500).json({ error: "Could not save the airport schedule." }); }
});

app.post("/api/custom-route", async (req, res) => {
  const date = String(req.body?.date ?? "");
  const route = {
    origin: String(req.body?.origin ?? "").trim().toUpperCase(), originCity: String(req.body?.originCity ?? "").trim(), originFlag: String(req.body?.originFlag ?? "").trim(),
    destination: String(req.body?.destination ?? "").trim().toUpperCase(), destinationCity: String(req.body?.destinationCity ?? "").trim(), destinationFlag: String(req.body?.destinationFlag ?? "").trim(),
    airline: String(req.body?.airline ?? "").trim(), airlineEmoji: String(req.body?.airlineEmoji ?? "").trim(), flightNumber: String(req.body?.flightNumber ?? "").trim(),
    aircraft: String(req.body?.aircraft ?? "").trim(), duration: String(req.body?.duration ?? "").trim(),
  };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !route.origin || !route.destination || !route.flightNumber) return res.status(400).json({ error: "Choose a date, origin, destination, and flight number." });
  try {
    await ensureSchema();
    const stored = await pool.query("SELECT value FROM settings WHERE key = 'airport_schedule'");
    const schedule = stored.rows[0] ? JSON.parse(stored.rows[0].value) : {};
    const next = schedule && typeof schedule === "object" ? schedule : {};
    const previous = next[date];
    const airports = Array.isArray(previous) ? previous : (Array.isArray(previous?.airports) ? previous.airports : []);
    const routeCount = Array.isArray(previous) ? 4 : (Number.isFinite(Number(previous?.routeCount)) ? Number(previous.routeCount) : 0);
    const customRoutes = Array.isArray(previous?.customRoutes) ? previous.customRoutes : [];
    next[date] = { airports, routeCount, customRoutes: [...customRoutes, route] };
    await pool.query("INSERT INTO settings (key, value) VALUES ('airport_schedule', $1) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value", [JSON.stringify(next)]);
    const boardWarning = await updateExistingBoard();
    res.json({ boardWarning, date, route, schedule: next });
  } catch { res.status(500).json({ error: "Could not save the one-time route." }); }
});

app.post("/api/remove-schedule", async (req, res) => {
  const date = String(req.query.date ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ error: "Choose a valid date." });
  try {
    await ensureSchema();
    const stored = await pool.query("SELECT value FROM settings WHERE key = 'airport_schedule'");
    const schedule = stored.rows[0] ? JSON.parse(stored.rows[0].value) : {};
    const next = schedule && typeof schedule === "object" ? schedule : {};
    if (!Object.prototype.hasOwnProperty.call(next, date)) return res.status(404).json({ error: "Saved day not found." });
    delete next[date];
    await pool.query("INSERT INTO settings (key, value) VALUES ('airport_schedule', $1) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value", [JSON.stringify(next)]);
    const boardWarning = await updateExistingBoard();
    res.json({ boardWarning, removed: date, schedule: next });
  } catch { res.status(500).json({ error: "Could not remove the saved day." }); }
});

async function getPlan(date: string, airports: string[], routeCount: number, customRoutes: any[]) {
  const signature = JSON.stringify({ airports, routeCount, customRoutes });
  const existing = await pool.query("SELECT routes FROM daily_route_plans WHERE date = $1 AND signature = $2", [date, signature]);
  if (existing.rows[0]) return existing.rows[0].routes;
    // Keep a separate pool for each airport and take turns choosing from them.
    // That keeps multi-airport posts balanced (for example, two airports and
    // four routes becomes two routes per airport whenever possible).
    const candidatePools: any[][] = [];
    const isEgyptAir = (route: any) => String(route.airline ?? "").toLowerCase().replace(/[^a-z]/g, "").includes("egyptair");
    for (const airport of airports) {
      const result = await pool.query("SELECT origin, origin_city AS \"originCity\", origin_flag AS \"originFlag\", destination, destination_city AS \"destinationCity\", destination_flag AS \"destinationFlag\", airline, airline_emoji AS \"airlineEmoji\", flight_number AS \"flightNumber\", aircraft, duration FROM routes WHERE UPPER(origin) = $1 OR UPPER(destination) = $1 ORDER BY RANDOM() LIMIT 20", [String(airport).toUpperCase()]);
      // The database order is already random; this stable sort simply moves
      // EgyptAir options ahead of other matching routes in each airport pool.
      candidatePools.push(result.rows.sort((a: any, b: any) => Number(isEgyptAir(b)) - Number(isEgyptAir(a))));
    }
    const selectedAirportCodes = new Set(airports.map((airport: string) => String(airport).toUpperCase()));
    const routeKey = (route: any) => [route.origin, route.destination].sort().join("-");
    const directSelectedRoutes = candidatePools.flat()
      .filter((route: any) => selectedAirportCodes.has(String(route.origin).toUpperCase()) && selectedAirportCodes.has(String(route.destination).toUpperCase()))
      .sort((a: any, b: any) => Number(isEgyptAir(b)) - Number(isEgyptAir(a)));
    const picked: any[] = [], used = new Set<string>();

    // Always include direct connections between selected airports first. A
    // route from one chosen airport straight to another is useful for the
    // schedule and should not lose out to unrelated matches.
    for (const route of directSelectedRoutes) {
      if (picked.length >= routeCount) break;
      const key = routeKey(route);
      if (used.has(key)) continue;
      used.add(key);
      picked.push(route);
    }

    let addedInRound = true;
    while (picked.length < routeCount && addedInRound) {
      addedInRound = false;
      for (const pool of candidatePools) {
        if (picked.length >= routeCount) break;
        const route = pool.find((item: any) => !used.has(routeKey(item)));
        if (!route) continue;
        used.add(routeKey(route));
        picked.push(route);
        addedInRound = true;
      }
    }
    if (!picked.length && !customRoutes.length) throw new Error("No routes found for the scheduled airports.");
    const routesToPost = [...customRoutes, ...picked].sort((a, b) => durationMinutes(a.duration) - durationMinutes(b.duration));
    const saved = await pool.query(`INSERT INTO daily_route_plans(date, signature, routes) VALUES ($1, $2, $3::jsonb)
      ON CONFLICT(date) DO UPDATE SET signature = EXCLUDED.signature, routes = EXCLUDED.routes, posted = FALSE
      WHERE daily_route_plans.signature <> EXCLUDED.signature RETURNING routes`, [date, signature, JSON.stringify(routesToPost)]);
    if (saved.rows[0]) return saved.rows[0].routes;
    const winner = await pool.query("SELECT routes FROM daily_route_plans WHERE date = $1", [date]);
    return winner.rows[0].routes;
}

async function syncAtlas(refreshBoard = false) {
  if (!process.env.ATLAS_API_KEY) throw new Error("Add ATLAS_API_KEY to the Vercel project first.");
  const response = await fetch("https://atlas.va-center.com/api/external/routes/all", {
    headers: { Authorization: `Bearer ${process.env.ATLAS_API_KEY}` }, signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`Atlas route sync failed (HTTP ${response.status}). Check the API key and Atlas access.`);
  const payload = await response.json();
  if (!Array.isArray(payload.data)) throw new Error("Atlas returned an unexpected route response. No changes were saved.");
  const index = indexAtlasRoutes(payload.data);
  const matched = Object.values(index).filter(Boolean).length;
  if (payload.data.length && !matched) throw new Error(`Atlas returned routes in an unrecognized format. Fields: ${Object.keys(payload.data[0] || {}).join(", ")}. No changes were saved.`);
  const snapshot = { index, syncedAt: new Date().toISOString(), total: payload.data.length, matched, ambiguous: Object.values(index).filter(value => value === null).length };
  await pool.query("INSERT INTO settings (key, value) VALUES ('atlas_route_index', $1) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value", [JSON.stringify(snapshot)]);
  if (refreshBoard) await updateExistingBoard();
  return { syncedAt: snapshot.syncedAt, total: snapshot.total, matched: snapshot.matched, ambiguous: snapshot.ambiguous };
}

app.post("/api/atlas-sync", async (_req, res) => {
  try { await ensureSchema(); res.json(await syncAtlas(true)); }
  catch (error) { res.status(503).json({ error: error instanceof Error ? error.message : "Atlas sync failed." }); }
});

async function refreshWeeklyBoard(testChannel = false) {
  const settings = await pool.query("SELECT key, value FROM settings WHERE key IN ('airport_schedule', 'weekly_board_messages', 'atlas_route_index')");
  const values = Object.fromEntries(settings.rows.map(row => [row.key, row.value]));
  const schedule = values.airport_schedule ? JSON.parse(values.airport_schedule) : {};
  const atlasIndex = values.atlas_route_index ? JSON.parse(values.atlas_route_index).index : {};
  const oldBoard = values.weekly_board_messages ? JSON.parse(values.weekly_board_messages) : {};
  // At 19:00 UTC the operational day switches to tomorrow, just like the daily post.
  const operationalDate = new Date(Date.now() + 5 * 3600000).toISOString().slice(0, 10);
  const dates = dateRange(mondayOf(operationalDate));
  const days = [];
  for (const date of dates) {
    const entry = schedule[date];
    let routes = [];
    if (entry) {
      const airports = Array.isArray(entry) ? entry : entry.airports || [];
      const custom = Array.isArray(entry) ? [] : entry.customRoutes || [];
      const count = Array.isArray(entry) ? 4 : (Number.isFinite(Number(entry.routeCount)) ? Number(entry.routeCount) : 4);
      if (airports.length || custom.length) routes = await getPlan(date, airports, count, custom);
    } else {
      const posted = await pool.query("SELECT routes FROM daily_route_plans WHERE date = $1 AND posted = TRUE", [date]);
      if (posted.rows[0]) routes = posted.rows[0].routes;
    }
    routes = routes.map(route => withAtlasAircraft(route, atlasIndex));
    days.push({ date, routes });
  }
  const todayUTC = new Date().toISOString().slice(0, 10);
  const pages = paginateEmbeds(weeklyEmbeds(days, todayUTC));
  const heading = `${testChannel ? "🧪 **TEST BOARD**\n" : ""}✈️ **ROUTES OF THE WEEK**\n🗓️ ${dates[0]} — ${dates[6]} UTC\nFly the routes below and file your PIREP through Atlas.`;
  // Keep the board messages and update them instead of creating duplicates.
  const resultIds = [];
  let boardChannelId = oldBoard.channelId;
  for (let i = 0; i < pages.length; i++) {
    let sent;
    const content = i === 0 ? heading : "✈️ **ROUTES OF THE WEEK · continued**";
    try { sent = await sendDiscordMessage(content, { messageId: testChannel ? undefined : oldBoard.ids?.[i], embeds: pages[i], noPing: true, testChannel }); }
    catch (error) {
      if (error.status !== 404 || !oldBoard.ids?.[i]) throw error;
      sent = await sendDiscordMessage(content, { embeds: pages[i], noPing: true, testChannel });
    }
    resultIds.push(sent.id);
    boardChannelId = sent.channelId;
  }
  if (testChannel) return { start: dates[0], end: dates[6], pages: pages.length };
  // Remove surplus pages after a shorter board update.
  for (const id of (oldBoard.ids || []).slice(resultIds.length)) {
    const channel = process.env.DISCORD_CHANNEL_ID || oldBoard.channelId;
    if (channel && process.env.DISCORD_BOT_TOKEN) await fetch(`https://discord.com/api/v10/channels/${channel}/messages/${id}`, { method: "DELETE", headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` } });
  }
  await pool.query("INSERT INTO settings (key, value) VALUES ('weekly_board_messages', $1) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value", [JSON.stringify({ ids: resultIds, channelId: boardChannelId })]);
  return { start: dates[0], end: dates[6], pages: pages.length };
}

async function updateExistingBoard() {
  try {
    const current = await pool.query("SELECT value FROM settings WHERE key = 'weekly_board_messages'");
    if (current.rows[0]) await refreshWeeklyBoard();
    return undefined;
  } catch (error) {
    console.error("Weekly board refresh failed:", error);
    return "Saved successfully, but the weekly board could not be refreshed.";
  }
}

app.post("/api/weekly-board", async (req, res) => {
  try { await ensureSchema(); res.json(await refreshWeeklyBoard(req.body?.test === true)); }
  catch (error) { res.status(503).json({ error: error instanceof Error ? error.message : "Could not update the weekly board." }); }
});

app.post("/api/post-routes", async (req, res) => {
  try {
    await ensureSchema();
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const defaultDate = tomorrow.toISOString().slice(0, 10);
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(req.body?.date ?? "")) ? req.body.date : defaultDate;
    const featured = await pool.query("SELECT value FROM settings WHERE key = 'featured_airports'");
    const scheduled = await pool.query("SELECT value FROM settings WHERE key = 'airport_schedule'");
    const schedule = scheduled.rows[0] ? JSON.parse(scheduled.rows[0].value) : {};
    const scheduledDay = schedule?.[date];
    const airports = Array.isArray(scheduledDay) ? scheduledDay : (Array.isArray(scheduledDay?.airports) ? scheduledDay.airports : (featured.rows[0] ? JSON.parse(featured.rows[0].value) : []));
    const customRoutes = Array.isArray(scheduledDay?.customRoutes) ? scheduledDay.customRoutes : [];
    const requestedCount = Number(req.body?.routeCount);
    const configuredCount = Number(scheduledDay?.routeCount);
    const routeCount = Math.min(20, Math.max(0, Number.isFinite(requestedCount) ? requestedCount : (Number.isFinite(configuredCount) ? configuredCount : 4)));
    if ((!Array.isArray(airports) || !airports.length) && !customRoutes.length) return res.status(400).json({ error: `No airports or one-time routes are scheduled for ${date}.` });
    const routesToPost = await getPlan(date, airports, routeCount, customRoutes);
    const day = String(req.body?.day ?? "").trim() || ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][new Date(date + "T00:00:00Z").getUTCDay()];
    let atlasFresh = false;
    if (process.env.ATLAS_API_KEY) { try { await syncAtlas(); atlasFresh = true; } catch (error) { console.error("Atlas sync failed; posting without links:", error); } }
    const atlasSetting = await pool.query("SELECT value FROM settings WHERE key = 'atlas_route_index'");
    const atlasIndex = atlasFresh && atlasSetting.rows[0] ? JSON.parse(atlasSetting.rows[0].value).index : {};
    const lines = routesToPost.map((selected: any) => {
      const route = withAtlasAircraft(selected, atlasIndex);
      const origin = `${route.originCity || ""}${route.originFlag ? " " + route.originFlag : ""}(${route.origin})`;
      const destination = `${route.destinationCity || ""}${route.destinationFlag ? " " + route.destinationFlag : ""}(${route.destination})`;
      const tail = route.airlineEmoji ? `:${route.airlineEmoji}:` : "";
      const details = [route.flightNumber || "", `${origin} —> ${destination}`, route.aircraft || "", route.duration || ""].filter(Boolean).join(" | ");
      const link = pirepUrl(route, atlasIndex);
      return [tail, details].filter(Boolean).join(" ") + (link ? ` | [File PIREP](${link})` : "");
    });
    const pages = [`${req.body?.includePilotPing !== false ? "<@&1208309349064376320>\n" : ""}**${day}**\n\n`];
    for (const line of lines) {
      if (line.length > 1400) throw new Error("A route is too long to post to Discord. Shorten its details.");
      if ((pages[pages.length - 1] + line).length > 1500) pages.push(`**${day} (continued)**\n\n`);
      pages[pages.length - 1] += line + "\n\n";
    }
    pages[pages.length - 1] += "📌 NOTAMs are pinned to the channel";
    for (const page of pages) await sendDiscordMessage(page);
    await pool.query("UPDATE daily_route_plans SET posted = TRUE WHERE date = $1", [date]);
    // A manual count override becomes the saved count, so the board keeps the
    // same selection that was just posted instead of drawing a different set.
    if (req.body?.manual === true && scheduledDay && Number.isFinite(requestedCount)) {
      const entry = Array.isArray(scheduledDay) ? { airports: scheduledDay, customRoutes: [] } : scheduledDay;
      schedule[date] = { ...entry, routeCount };
      await pool.query("INSERT INTO settings (key, value) VALUES ('airport_schedule', $1) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value", [JSON.stringify(schedule)]);
    }
    if (req.body?.manual !== true) { delete schedule[date]; await pool.query("INSERT INTO settings (key, value) VALUES ('airport_schedule', $1) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value", [JSON.stringify(schedule)]); await pool.query("INSERT INTO settings (key, value) VALUES ('featured_airports', '[]') ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value"); }
    let boardWarning;
    try { await refreshWeeklyBoard(); } catch (error) { boardWarning = "Daily routes posted, but the weekly board could not be refreshed."; console.error(boardWarning, error); }
    res.json({ message: `Posted ${routesToPost.length} routes for ${day}`, count: routesToPost.length, day, date, boardWarning });
  } catch (error) { res.status(503).json({ error: error instanceof Error ? error.message : "Could not post routes to Discord." }); }
});


app.post("/api/remove-airport", async (req, res) => {
  const code = String(req.query.code ?? "").trim().toUpperCase();
  if (!code) return res.status(400).json({ error: "Airport code is required." });
  try { await ensureSchema(); const result = await pool.query("SELECT value FROM settings WHERE key = 'featured_airports'"); const current = result.rows[0] ? JSON.parse(result.rows[0].value) : []; if (!Array.isArray(current) || !current.includes(code)) return res.status(404).json({ error: "Airport not found." }); const airports = current.filter((airport: string) => airport !== code); await pool.query("INSERT INTO settings (key, value) VALUES ('featured_airports', $1) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value", [JSON.stringify(airports)]); res.json({ removed: code, airports }); }
  catch { res.status(500).json({ error: "Could not remove airport." }); }
});

export default app;
