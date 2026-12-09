import { describe, expect, it } from "vitest";
import { bandOf, type Found } from "../src/shared/framework.ts";
import type { Kind } from "../src/shared/pull-moments.ts";
import { BANDS, score } from "../src/shared/pull.ts";

let n = 0;
const m = (kind: Kind, at: number, confidence = 0.9, text = `${kind} at ${at}`): Found => ({
  id: `mom_${++n}`,
  kind,
  at,
  confidence,
  text,
  title: null,
  speaker: kind.startsWith("seller") ? "Dana" : "Priya",
  turnIds: [`t${at}`],
});

describe("score", () => {
  it("is zero with no PULL and nothing found", () => {
    const s = score([]);
    expect(s.total).toBe(0);
    expect(s.band).toBe("none");
    expect(s.verdict?.yes).toBe(false);
    expect(s.start.length).toBeGreaterThan(0);
  });

  it("gives each letter up to 25 from what the buyer said", () => {
    const s = score([m("buyer_project", 10), m("buyer_project", 40), m("buyer_unavoidable", 60)]);
    const [p, u, l1, l2] = s.parts;
    expect(p!.score).toBeGreaterThan(u!.score);
    expect(p!.score).toBeLessThanOrEqual(25);
    expect(u!.score).toBeGreaterThanOrEqual(13);
    expect(l1!.score + l2!.score).toBe(0);
    expect(p!.evidence.reduce((sum, e) => sum + e.points, 0)).toBe(p!.score);
    expect(s.total).toBe(p!.score + u!.score);
  });

  it("counts the buyer trying to buy toward Unavoidable", () => {
    const s = score([m("buyer_pulls", 100)]);
    expect(s.verdict?.yes).toBe(true);
    expect(s.parts[1]!.score).toBeGreaterThan(0);
  });

  it("takes polite interest off Unavoidable, never below zero", () => {
    const urgent = score([m("buyer_unavoidable", 10)]);
    const hedged = score([m("buyer_unavoidable", 10), m("buyer_brush_off", 50), m("buyer_brush_off", 60)]);
    expect(urgent.parts[1]!.score - hedged.parts[1]!.score).toBe(6);
    expect(hedged.parts[1]!.evidence.reduce((sum, e) => sum + e.points, 0)).toBe(hedged.parts[1]!.score);
    expect(score([m("buyer_brush_off", 50)]).parts[1]!.score).toBe(0);
  });

  it("only charges for a pitch made before PULL was visible", () => {
    const early = score([m("seller_pitches", 5), m("buyer_project", 30), m("buyer_unavoidable", 40)]);
    const late = score([m("buyer_project", 30), m("buyer_unavoidable", 40), m("seller_pitches", 60)]);
    expect(early.deductions.map((d) => d.key)).toEqual(["pitched_early"]);
    expect(late.deductions).toEqual([]);
    expect(late.total - early.total).toBe(3);
    expect(early.stop[0]!.points).toBe(-3);
  });

  it("caps what the selling can cost", () => {
    const many = [1, 2, 3, 4, 5, 6].flatMap((i) => [m("seller_pitches", i), m("seller_convinces", i + 10), m("seller_leads", i + 20)]);
    const all = [m("buyer_project", 100), m("buyer_project", 110), m("buyer_unavoidable", 120), m("buyer_options", 130), m("buyer_limitations", 140)];
    const clean = score(all);
    const messy = score([...many, ...all], { selfWords: 800, totalWords: 1000 });
    expect(clean.total - messy.total).toBe(15);
    expect(messy.lost).toBe(15);
    expect(messy.stop.some((a) => a.title.includes("80%"))).toBe(true);
  });

  it("credits a good question with what the buyer said next", () => {
    const s = score([m("seller_asks_why_now", 10), m("buyer_unavoidable", 30), m("buyer_project", 400)]);
    const keep = s.keep.find((a) => a.title.includes("can't wait"));
    expect(keep?.points).toBe(s.parts[1]!.score);
    // The seller asked why now, so that isn't something to start.
    expect(s.start.some((a) => a.title.includes("next year"))).toBe(false);
  });

  it("never promises more than 100", () => {
    const s = score([m("seller_pitches", 1), m("buyer_project", 10, 0.6)]);
    expect(s.potential).toBeGreaterThan(s.total);
    expect(s.potential).toBeLessThanOrEqual(100);
  });

  it("is the same for the same moments in any order", () => {
    const found = [m("buyer_project", 10), m("seller_pitches", 5), m("buyer_limitations", 80, 0.7), m("buyer_brush_off", 200)];
    expect(score([...found].reverse())).toEqual(score(found));
  });
});

describe("bandOf", () => {
  it("names the four bands", () => {
    expect([0, 24, 25, 49, 50, 74, 75, 100].map((n) => bandOf(BANDS, n))).toEqual(["none", "none", "weak", "weak", "some", "some", "strong", "strong"]);
  });
});
