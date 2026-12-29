import { describe, expect, it } from "vitest";
import {
  appendFingerprint,
  appendRecentPrompt,
  fingerprintPrompt,
  hasSignificantOverlap,
  summarizePrompt,
} from "@/lib/dedupe";
import { MAX_FINGERPRINTS, MAX_RECENT_PROMPTS } from "@/lib/constants";
import type { EmailPrompt } from "@/lib/types";

function makeEmail(overrides: Partial<EmailPrompt> = {}): EmailPrompt {
  return {
    type: "email",
    category: "report a problem",
    setting: "academic",
    recipient: "the campus IT help desk",
    situation: "Your seminar presentation is tomorrow and the projector in Room 214 will not connect to your laptop.",
    instructions: [
      "Describe the technical problem with the projector in detail.",
      "Ask whether another room with working equipment is available tomorrow morning.",
      "Explain how this issue affects your presentation schedule.",
    ],
    difficulty: "standard",
    time_limit_seconds: 420,
    ...overrides,
  };
}

describe("prompt deduplication", () => {
  it("caps fingerprints at 200 and recent summaries at 30", () => {
    let fingerprints = [] as ReturnType<typeof appendFingerprint>;
    let summaries = [] as ReturnType<typeof appendRecentPrompt>;
    for (let i = 0; i < 230; i++) {
      const p = makeEmail({ situation: `Situation number ${i} about a different campus topic ${i * 7}.` });
      fingerprints = appendFingerprint(fingerprints, p);
      summaries = appendRecentPrompt(summaries, p);
    }
    expect(fingerprints).toHaveLength(MAX_FINGERPRINTS);
    expect(summaries).toHaveLength(MAX_RECENT_PROMPTS);
  });

  it("flags exact fingerprint duplicates", () => {
    const p = makeEmail();
    const fingerprints = appendFingerprint([], p);
    expect(hasSignificantOverlap(p, [], fingerprints)).toBe(true);
    expect(fingerprintPrompt(p)).toBe(fingerprintPrompt(makeEmail()));
  });

  it("flags >40% keyword overlap with recent prompts, allows fresh scenarios", () => {
    const original = makeEmail();
    const recycled = makeEmail({
      recipient: "the IT help desk",
      situation: "Your seminar presentation is tomorrow and the projector in Room 214 will not connect to your laptop again.",
    });
    const fresh = makeEmail({
      category: "recommend someone",
      recipient: "the club president",
      situation: "A graduating member of the robotics club is applying for a paid internship at a local engineering firm.",
      instructions: [
        "Recommend this student with two specific strengths from club projects.",
        "Describe a situation where their teamwork made a difference.",
        "Offer to provide further references if needed.",
      ],
    });
    expect(hasSignificantOverlap(recycled, [summarizePrompt(original)])).toBe(true);
    expect(hasSignificantOverlap(fresh, [summarizePrompt(original)])).toBe(false);
  });

  it("prevents visible repeats across a 50-prompt sequence", () => {
    const wordsA = [
      "greenhouse", "rowing", "archival", "costume", "solar", "radio", "bicycle",
      "pottery", "chemistry", "choir", "dining", "chess", "beehive", "telescope",
      "fossil", "theater", "robotics", "quilt", "drum", "lantern", "kayak",
      "globe", "banner", "chalk", "helmet", "violin", "basket", "compass",
      "microscope", "garden", "orchard", "sailboat", "ceramic", "puppet",
      "laboratory", "voucher", "tournament", "apiary", "observatory", "museum",
      "circuit", "embroidery", "percussion", "candle", "paddle", "cartography",
      "textile", "blackboard", "goalkeeper", "harp",
    ];
    const wordsB = [
      "seedlings", "shells", "maps", "trunks", "inverters", "antennas", "locks",
      "glazes", "balances", "folders", "menus", "clocks", "frames", "lenses",
      "drawers", "scripts", "motors", "patterns", "sticks", "wicks", "blades",
      "stands", "fabric", "trays", "visors", "strings", "weave", "needles",
      "slides", "trowels", "pruners", "ropes", "kilns", "masks", "beakers",
      "coupons", "brackets", "hives", "charts", "plaques", "boards", "threads",
      "mallets", "holders", "oars", "atlases", "ribbons", "erasers", "gloves",
      "pedals",
    ];
    const places = [
      "conservatory", "boathouse", "archive", "workshop", "observatory", "annex",
      "studio", "atrium", "laboratory", "courtyard", "auditorium", "basement",
      "greenhouse", "library", "hangar", "cellar", "terrace", "gallery", "shed",
      "loft", "dock", "pavilion", "chamber", "hallway", "lobby", "canteen",
      "mezzanine", "cloister", "depot", "studio-b", "alcove", "rotunda",
      "gazebo", "pantry", "veranda", "colonnade", "workroom", "locker-room",
      "reading-room", "hall", "printing-room", "storehouse", "annex-b",
      "music-room", "courtyard-b", "vault", "tower", "stairwell", "studio-c",
      "yard",
    ];
    const firstNames = [
      "Elena", "Marcus", "Priya", "Tomas", "Amina", "Jonas", "Clara", "Felix",
      "Leila", "Hugo", "Nora", "Omar", "Iris", "Dario", "Sofia", "Kai",
      "Mei", "Elias", "Freya", "Amir", "Vera", "Ravi", "Lena", "Theo", "Zara",
    ];
    const lastNames = ["Berg", "Vale", "Shah", "Ruiz", "Kim", "Novak", "Pike", "Lin"];
    const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
    const pool = Array.from({ length: 50 }, (_, i) => {
      const a = wordsA[i]!;
      const b = wordsB[i]!;
      const place = places[i]!;
      const first = firstNames[i % 25]!;
      const last = lastNames[Math.floor(i / 25)]!;
      const day = days[i % 7]!;
      return makeEmail({
        category: (["request information", "report a problem", "recommend someone", "invite someone", "ask to change a schedule"] as const)[i % 5],
        recipient: `${first} ${last}`,
        situation: `${a} ${b} require attention at the ${place} by ${day}.`,
        instructions: [
          `Explain why ${a} ${b} need attention.`,
          `Request a meeting with ${first} about ${place}.`,
          `Describe one ${b} task finished before ${day}.`,
        ],
      });
    });
    const accepted: EmailPrompt[] = [];
    let summaries: ReturnType<typeof appendRecentPrompt> = [];
    let fingerprints: ReturnType<typeof appendFingerprint> = [];
    for (const candidate of pool) {
      if (hasSignificantOverlap(candidate, summaries, fingerprints)) continue;
      accepted.push(candidate);
      summaries = appendRecentPrompt(summaries, candidate);
      fingerprints = appendFingerprint(fingerprints, candidate);
      if (accepted.length === 50) break;
    }
    expect(accepted).toHaveLength(50);
    expect(new Set(fingerprints.map((f) => f.fingerprint)).size).toBe(50);
    for (let i = 0; i < accepted.length; i++) {
      for (let j = Math.max(0, i - 29); j < i; j++) {
        expect(hasSignificantOverlap(accepted[i]!, [summarizePrompt(accepted[j]!)])).toBe(false);
      }
    }
  });
});
