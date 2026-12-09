// PULLeval: turns the moments Sparkle found in a sales call into a PULL score and a
// Start / Stop / Continue list.
//
// It's arithmetic, not a model: the same moments always give the same score, and every point on
// the page traces back to a line someone said. It runs in the browser while moments stream in, and
// in the Worker for the finished result.

import {
  bandOf,
  charge,
  clamp,
  earn,
  evidenceOf,
  quoteOf,
  type Advice,
  type Bands,
  type Deduction,
  type Found,
  type Framework,
  type PartScore,
  type Score,
  type TalkShare,
} from "./framework.ts";
import { CREDIT, DEFS, MOMENTS, PARTS, type Kind, type Letter } from "./pull-moments.ts";

// One clear line earns most of a letter; more lines fill in the rest with shrinking returns.
const EVIDENCE_WEIGHT = 0.8;
const BRUSH_OFF_COST = 3;
// What the seller did can cost this much at most: the score is about the buyer's demand first.
const MAX_DEDUCTIONS = 15;

export const BANDS: Bands = {
  strong: { label: "Strong PULL", line: "They're trying to buy.", min: 75 },
  some: { label: "Some PULL", line: "There's a real project here. Parts of it are still missing.", min: 50 },
  weak: { label: "Weak PULL", line: "Maybe interest, not demand.", min: 25 },
  none: { label: "No PULL", line: "Nothing here says they need this now.", min: 0 },
};

const def = (m: Found) => DEFS[m.kind as Kind];

export function score(moments: Found[], talk?: TalkShare): Score {
  const found = [...moments].filter((m) => m.kind in DEFS).sort((a, b) => a.at - b.at);
  const parts = PARTS.map((part) => letterScore(part, found));
  const pulled = found.some((m) => m.kind === "buyer_pulls");
  const sellerTalk = talk && talk.totalWords > 0 ? talk.selfWords / talk.totalWords : null;

  const deductions = deduct(found, sellerTalk);
  const earned = parts.reduce((sum, l) => sum + l.score, 0);
  const lost = Math.min(
    MAX_DEDUCTIONS,
    deductions.reduce((sum, d) => sum + d.points, 0),
  );
  const total = clamp(earned - lost);

  const start = startAdvice(parts, found, total);
  const stop = stopAdvice(deductions, sellerTalk);
  const keep = keepAdvice(found, parts);
  const gain = start.reduce((sum, a) => sum + a.points, 0);
  const band = bandOf(BANDS, total);

  return {
    total,
    potential: clamp(total + gain + lost),
    band,
    headline: BANDS[band].label,
    summary: BANDS[band].line,
    // Rob's own test for PULL: did the buyer try to buy without being asked?
    verdict: pulled
      ? { yes: true, text: "They pulled: the buyer tried to move this forward without being asked." }
      : { yes: false, text: "They didn't pull: the buyer never tried to move this forward on their own." },
    parts,
    deductions,
    lost,
    start,
    stop,
    keep,
  };
}

// ── Letters: what the buyer said ─────────────────────────────────────────────────────────────────

function letterScore(part: (typeof PARTS)[number], found: Found[]): PartScore {
  const lines = found.filter((m) => def(m).role === "other" && def(m).part === part.key);
  let { score: scored, evidence } = earn(lines, part.max, EVIDENCE_WEIGHT);
  // Polite interest is the buyer saying it can wait. Each one takes a little off Unavoidable.
  if (part.key === "U") {
    for (const m of found.filter((m) => m.kind === "buyer_brush_off")) {
      const points = Math.min(BRUSH_OFF_COST, scored);
      if (points === 0) break;
      scored -= points;
      evidence.push(evidenceOf(m, -points));
    }
  }
  evidence = evidence.sort((a, b) => a.at - b.at);
  return { ...part, score: scored, evidence, note: scored < 13 ? part.empty : "" };
}

// ── Deductions: what the seller did ──────────────────────────────────────────────────────────────

function deduct(found: Found[], sellerTalk: number | null): Deduction[] {
  const out: Deduction[] = [];
  const add = (key: string, label: string, each: number, cap: number, lines: Found[]) => {
    if (lines.length) out.push({ key, label, ...charge(lines, each, cap) });
  };

  // A pitch is fine once the buyer has said what they're doing and why it can't wait.
  const early = found.filter((m) => m.kind === "seller_pitches" && !pullVisibleBefore(found, m.at));
  add("pitched_early", "Pitched before PULL was visible", 3, 9, early);
  add("convinced", "Tried to convince", 2, 6, found.filter((m) => m.kind === "seller_convinces"));
  add("led", "Asked leading questions", 1, 3, found.filter((m) => m.kind === "seller_leads"));

  if (sellerTalk !== null && sellerTalk > 0.55) {
    out.push({
      key: "talked",
      label: `Talked ${Math.round(sellerTalk * 100)}% of the call`,
      points: sellerTalk > 0.65 ? 3 : 2,
      evidence: [],
    });
  }
  return out;
}

function pullVisibleBefore(found: Found[], at: number): boolean {
  const before = found.filter((m) => m.at < at);
  const has = (...kinds: Kind[]) => before.some((m) => kinds.includes(m.kind as Kind));
  return has("buyer_project") && has("buyer_unavoidable", "buyer_pulls");
}

// ── Start / Stop / Continue ──────────────────────────────────────────────────────────────────────

const START: Record<Letter, { title: string; detail: string }> = {
  P: {
    title: "Open by asking why they took the call",
    detail:
      "Try “Why did you take the call? What would be most helpful to get out of it?” You're listening for work that's already on their to-do list, not a pain point.",
  },
  U: {
    title: "Ask “Why not wait and do it next year?”",
    detail:
      "Importance isn't urgency. Let them tell you what breaks if this slips: a deadline, a commitment, a customer. If nothing does, that's your answer.",
  },
  L1: {
    title: "Ask what they've already tried",
    detail: "“What have you tried so far?” People with a real project have looked at ways to get it done. If they haven't looked, it isn't urgent yet.",
  },
  L2: {
    title: "Ask “Are your existing options good enough?”",
    detail: "You want the failure in their words: what broke, what's too slow, what it can't do for this project. Your pitch is the answer to that and nothing else.",
  },
};

function startAdvice(letters: PartScore[], found: Found[], total: number): Advice[] {
  const out: Advice[] = [];
  const asked = (kind: Kind) => found.some((m) => m.kind === kind);
  const asksFor: Record<Letter, Kind> = {
    P: "seller_asks_project",
    U: "seller_asks_why_now",
    L1: "seller_asks_options",
    L2: "seller_asks_options",
  };

  for (const l of [...letters].sort((a, b) => a.score - b.score)) {
    if (l.score >= 15 || asked(asksFor[l.key as Letter])) continue;
    // Asking doesn't create demand, so count on about half of what's missing.
    out.push({ ...START[l.key as Letter], points: Math.round((l.max - l.score) * 0.5) });
  }

  // The clearest brush-off in the call makes the point best.
  const brushOff = found.filter((m) => m.kind === "buyer_brush_off").sort((a, b) => b.confidence - a.confidence)[0];
  if (brushOff && !asked("seller_tests_no_pull")) {
    out.push({
      title: "Call out polite interest",
      detail:
        "When you hear this, say what you see: “I'm not hearing you say you need this right now. Is that fair?” A clear no today beats a deck nobody opens.",
      points: 0,
      quote: quoteOf(brushOff),
    });
  } else if (!asked("seller_tests_no_pull") && total < BANDS.strong.min) {
    out.push({
      title: "Make it OK to say no",
      detail: "Assume by default they're fine not buying, and let them convince you otherwise. “It's completely fine if this isn't a priority” gets you the truth faster.",
      points: 0,
    });
  }

  const visible = letters.filter((l) => l.score >= 13).length;
  if (visible >= 2 && !asked("seller_recaps")) {
    out.push({
      title: "Play it back before you pitch",
      detail: "“You're trying to do X, but Y isn't good enough because Z. Did I get that right?” If they correct you, you've learned the real project.",
      points: 0,
    });
  }
  return out;
}

const STOP: Record<string, { title: string; detail: string }> = {
  pitched_early: {
    title: "Stop pitching before you've heard the project",
    detail: "You described the product before they'd said what they're doing and why it can't wait. Until then there's nothing for the pitch to fit.",
  },
  convinced: {
    title: "Stop trying to convince",
    detail: "Pushing back on a hesitation, or adding a deadline of your own, doesn't create demand. Ask what's behind it, and be ready to hear that it isn't a fit.",
  },
  led: {
    title: "Stop asking leading and pain questions",
    detail: "Magic-wand and pain-point questions get agreement, not information. People complain about plenty of things they'll never act on.",
  },
  talked: {
    title: "Stop doing most of the talking",
    detail: "The call is for finding out what they're trying to do. Aim to talk less than half of it.",
  },
};

function stopAdvice(deductions: Deduction[], sellerTalk: number | null): Advice[] {
  return [...deductions]
    .sort((a, b) => b.points - a.points)
    .map((d) => {
      const first = d.evidence[0];
      return {
        title: d.key === "talked" && sellerTalk !== null ? `Stop talking ${Math.round(sellerTalk * 100)}% of the call` : STOP[d.key]!.title,
        detail: STOP[d.key]!.detail,
        points: -d.points,
        quote: first ? { text: first.text, at: first.at, speaker: first.speaker } : undefined,
      };
    });
}

const KEEP: Partial<Record<Kind, { title: string; detail: string }>> = {
  seller_asks_project: {
    title: "Asking what they're trying to get done",
    detail: "An open question about their work, before anything about yours.",
  },
  seller_asks_why_now: {
    title: "Asking why it can't wait",
    detail: "You tested the urgency and didn't assume it.",
  },
  seller_asks_options: {
    title: "Asking what they've tried",
    detail: "Their options and where those fall short tell you what to position against.",
  },
  seller_recaps: {
    title: "Playing their situation back",
    detail: "Checking your read in their words keeps you on their side of the table.",
  },
  seller_tests_no_pull: {
    title: "Making it OK to say no",
    detail: "You gave them a way out, which is how you find out whether the demand is real.",
  },
};

// What a buyer said in the minute and a half after a good question is credited to the question.
const ANSWER_WINDOW_SECS = 90;

function keepAdvice(found: Found[], letters: PartScore[]): Advice[] {
  const out: Advice[] = [];
  for (const [kind, text] of Object.entries(KEEP) as [Kind, { title: string; detail: string }][]) {
    const asks = found.filter((m) => m.kind === kind);
    if (!asks.length) continue;
    const letter = DEFS[kind].part;
    const keys: string[] = letter === "L1" ? ["L1", "L2"] : letter ? [letter] : [];
    const credited = new Set<string>();
    let points = 0;
    for (const l of letters.filter((l) => keys.includes(l.key))) {
      for (const e of l.evidence) {
        const answered = asks.some((a) => e.at >= a.at && e.at - a.at <= ANSWER_WINDOW_SECS);
        if (answered && e.points > 0 && !credited.has(e.momentId)) {
          credited.add(e.momentId);
          points += e.points;
        }
      }
    }
    out.push({ ...text, points, quote: quoteOf(asks[0]!) });
  }
  return out.sort((a, b) => b.points - a.points);
}

// ── The framework ────────────────────────────────────────────────────────────────────────────────

export const pull: Framework = {
  id: "pull",
  brand: { lead: "PULL", tail: "eval" },
  scoreName: "PULL score",
  dial: { low: "No PULL", high: "Strong PULL" },
  roles: { self: "seller", other: "buyer", ask: "Who was selling?" },
  noun: "call",
  moments: MOMENTS,
  parts: PARTS,
  bands: BANDS,
  score,
  copy: {
    headline: { before: "Did that sales call have ", mark: "PULL", after: "?" },
    lede: "Drop in a call transcript. Get a PULL score from 0 to 100 and a Start / Stop / Continue list in about a minute.",
    sourcesNote: "Or anything else with a speaker's name on each line.",
    aboutTitle: "What PULL is",
    about: [
      "PULL is ",
      { label: "Rob Snyder's", url: CREDIT.framework },
      " test for real demand. A buyer has it when all four of these are true about one thing they're working on. Each is worth 25 points, and only what the buyer says counts.",
    ],
    steps: [
      { title: "You drop in a transcript.", text: "Say who was selling, and that's the whole setup." },
      {
        title: "Sparkle reads the call.",
        text: `It listens for ${MOMENTS.length} moments, each described in a few plain sentences: the buyer naming a project, the seller pitching too early, a polite "send me a deck". You watch them come in.`,
      },
      {
        title: "The moments become a score.",
        text: "Simple arithmetic, so the same call always gets the same score, and every point links to the line that earned it.",
      },
    ],
    example: "buyer_unavoidable",
    breakdownLede: "Each letter is worth 25. Only what the buyer said counts toward it.",
    deductionsTitle: "What the selling cost",
    transcriptLegend: "Green lines added PULL, red ones cost points.",
    built:
      "Sparkle listened to the call for things like “the buyer says why it can't wait” and “the seller starts pitching”, and sent each one the moment it heard it. PULLeval adds them up. You can listen for your own moments the same way, live or after the call.",
    startEmpty: "Nothing to add. You looked for every part of PULL.",
    stopEmpty: "Nothing to stop. No pitching early, no convincing.",
    keepEmpty: "Nothing yet. The questions under Start are the place to begin.",
    footer: [
      "An unofficial scorer built on ",
      { label: "Rob Snyder's PULL framework", url: CREDIT.framework },
      ". The moments it listens for follow his ",
      { label: "call review rubric", url: CREDIT.rubric },
      ".",
    ],
  },
};
