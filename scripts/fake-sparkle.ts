// A stand-in for Sparkle's API, for working on the pages without a key or a quota.
// It "detects" moments with keyword rules, which is nothing like the real classifier: use it to
// see the screens move, never to judge a score.
//
//   pnpm dev:fake     runs this on http://localhost:8799 and the app against it

import { createServer, type ServerResponse } from "node:http";
import { MOMENTS, type Kind } from "../src/shared/pull-moments.ts";

const PORT = Number(process.env.FAKE_SPARKLE_PORT ?? 8799);
/** Seconds between turns "read", so a call takes a few seconds to score. */
const PACE_MS = Number(process.env.FAKE_SPARKLE_PACE_MS ?? 350);

interface Turn {
  id: string;
  speaker: string;
  name: string;
  start: number;
  end: number;
  text: string;
}

interface Conversation {
  id: string;
  title: string;
  metadata: Record<string, unknown>;
  turns: Turn[];
  moments: Record<string, unknown>[];
  createdAt: number;
}

const RULES: [role: "buyer" | "seller", kind: Kind, re: RegExp][] = [
  ["buyer", "buyer_pulls", /how fast could|i need this|order form|can you meet with my|what do i have to sign/i],
  ["buyer", "buyer_brush_off", /send me a deck|circle back|really interesting|let me look at it|get back to you/i],
  ["buyer", "buyer_limitations", /doesn't scale|don't have (four|three) months|falls apart|which i can't do|took three months/i],
  ["buyer", "buyer_unavoidable", /told the board|already committed|we can't\.|audit is in|unless we fix/i],
  ["buyer", "buyer_options", /we looked at|shadows a senior rep|shared wiki|building (a course|it) ourselves|contractor/i],
  ["buyer", "buyer_project", /we're opening|i have to get|i've been asked to|in the middle of/i],
  ["seller", "seller_recaps", /did i get that right|check i have this/i],
  ["seller", "seller_tests_no_pull", /not hearing you say|fine if this isn't/i],
  ["seller", "seller_asks_project", /why did you take the call|trying to solve right now/i],
  ["seller", "seller_asks_why_now", /why not (wait|stagger)|what happens if/i],
  ["seller", "seller_asks_options", /what have you tried|options good enough|what else are you looking/i],
  ["seller", "seller_convinces", /can't really afford|if you sign by|i hear you, but/i],
  ["seller", "seller_leads", /wouldn't it be great|magic wand|biggest pain points/i],
  ["seller", "seller_pitches", /share my screen|what we've built|we were founded|our platform|here's the short version/i],
];

const conversations = new Map<string, Conversation>();

function detect(c: Conversation): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = [];
  for (const t of c.turns) {
    const role = t.name.endsWith("(seller)") ? "seller" : "buyer";
    const rule = RULES.find(([r, , re]) => r === role && re.test(t.text));
    if (!rule) continue;
    out.push({
      id: `mom_${c.id.slice(4, 10)}${out.length}`,
      object: "moment",
      conversation_id: c.id,
      kind: rule[1],
      title: null,
      text: t.text,
      speaker: { key: t.speaker, name: t.name },
      at: t.end,
      confidence: 0.7 + ((t.text.length * 7) % 25) / 100,
      turn_ids: [t.id],
    });
  }
  return out;
}

/** How many turns have been "read" so far. */
function done(c: Conversation): number {
  return Math.min(c.turns.length, Math.floor((Date.now() - c.createdAt) / PACE_MS));
}

function released(c: Conversation): Record<string, unknown>[] {
  const upTo = done(c) >= c.turns.length ? Infinity : (c.turns[done(c)]?.start ?? Infinity);
  return c.moments.filter((m) => (m.at as number) <= upTo);
}

function view(c: Conversation) {
  const ended = done(c) >= c.turns.length;
  return {
    id: c.id,
    status: ended ? "ended" : "processing",
    title: c.title,
    metadata: c.metadata,
    progress: { turns_done: done(c), turns_total: c.turns.length },
    created_at: new Date(c.createdAt).toISOString(),
  };
}

function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));
}

function page(items: unknown[]) {
  return { items, page_info: { has_next_page: false, has_previous_page: false, end_cursor: null, start_cursor: null, total: items.length } };
}

createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://localhost:${PORT}`);
  const path = url.pathname.replace(/^\/public\/v1/, "");
  const [, resource, id, sub] = path.split("/");

  // Every moment the site asks for is "live" here.
  if (resource === "moments" && req.method === "GET") return send(res, 200, page(MOMENTS.map((m) => ({ name: m.name, status: "live" }))));
  if (resource !== "conversations") return send(res, 404, { code: "not_found", detail: "Not found" });

  if (id === "import" && req.method === "POST") {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const body = JSON.parse(raw) as { title: string; metadata: Record<string, unknown>; turns: Turn[] };
    const c: Conversation = {
      id: `cnv_${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}`,
      title: body.title,
      metadata: body.metadata ?? {},
      turns: body.turns,
      moments: [],
      createdAt: Date.now(),
    };
    c.moments = detect(c);
    conversations.set(c.id, c);
    return send(res, 202, { conversation: view(c) });
  }

  const c = conversations.get(id ?? "");
  if (!c) return send(res, 404, { code: "not_found.conversation", detail: "No such conversation" });
  if (!sub && req.method === "DELETE") {
    conversations.delete(c.id);
    res.writeHead(204).end();
    return;
  }
  if (!sub) return send(res, 200, view(c));
  if (sub === "moments") return send(res, 200, page(released(c)));
  if (sub === "turns") {
    return send(
      res,
      200,
      page(c.turns.map((t) => ({ client_turn_id: t.id, speaker_key: t.speaker, speaker_name: t.name, start_s: t.start, end_s: t.end, text: t.text, final: true }))),
    );
  }
  if (sub === "stream") {
    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" });
    res.write(": connected\n\n");
    let sent = 0;
    const tick = setInterval(() => {
      const out = released(c);
      for (; sent < out.length; sent++) {
        const event = { id: `evt_${sent}`, object: "event", type: "moment.detected", livemode: false, data: out[sent] };
        res.write(`id: ${sent + 1}\nevent: moment.detected\ndata: ${JSON.stringify(event)}\n\n`);
      }
      if (done(c) >= c.turns.length) {
        const event = { id: "evt_end", object: "event", type: "conversation.ended", livemode: false, data: { conversation: view(c) } };
        res.write(`id: ${sent + 1}\nevent: conversation.ended\ndata: ${JSON.stringify(event)}\n\n`);
        clearInterval(tick);
      }
    }, 150);
    req.on("close", () => clearInterval(tick));
    return;
  }
  send(res, 404, { code: "not_found", detail: "Not found" });
}).listen(PORT, () => console.log(`Fake Sparkle on http://localhost:${PORT}/public/v1`));
