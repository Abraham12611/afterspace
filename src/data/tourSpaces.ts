import type { Space, SpaceMeta, SpaceMember, Widget } from "./types";
import type { DemoPetState } from "../lib/demoPet";

/**
 * The three newer tour spaces, next to "the coven" (spaces.ts): each shows how a different group uses the same page.
 *  - flat 4b: housemates (ade, sol, mika, bree): money and chores.
 *  - across the water: a long-distance pair and a friend (nia, jonah, ama): two time zones, one page.
 *  - the night shift: a reading club of engineers (ivy, bao, reza, lune, otto): talking it through.
 * Everyone here is fictional. The essay names are invented. Only our own bundled tracks (public/music) are used, and no
 * photo cards are seeded (a photo wall needs real prints, and ours would be upstream's).
 * `TOUR_EXTRAS` holds what is not a card: skin, song, pet state, a sealed letter, a half-coloured postcard.
 */

/** Local YYYY-MM-DD, `days` from today, so seeded dates stay evergreen. */
function isoDaysFromNow(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const mk = (name: string, color: string, online: boolean): SpaceMember => ({ name, color, online });

/** One logged row for a check-in: the first `values.length` days, the rest empty. */
const row = (days: number, values: (number | null)[]): (number | null)[] =>
  Array.from({ length: days }, (_, i) => values[i] ?? null);

// ---------------------------------------------------------------- flat 4b

const FLAT_MEMBERS: SpaceMember[] = [
  mk("ade", "#ff7a3d", true),
  mk("sol", "#13b8a6", true),
  mk("mika", "#e63da8", false),
  mk("bree", "#7c5cff", true),
];

const FLAT_WIDGETS: Widget[] = [
  {
    id: "house-rules",
    type: "note",
    x: 48, y: 56, w: 260, h: 190, z: 2, rotate: -1.6,
    data: {
      text: "1. wash your own pan. 2. label the oat milk. 3. quiet after 11. 4. the good towels are not for guests.",
      author: "bree",
      tone: "warm",
      kicker: "house rules",
    },
  },
  {
    id: "bills",
    type: "expenseSplit",
    x: 332, y: 56, w: 260, h: 210, z: 3, rotate: 1,
    data: {
      title: "groceries + wifi",
      kicker: "the receipt got split",
      total: 212,
      splits: [
        { name: "ade", owes: 0, paid: 118 },
        { name: "bree", owes: 0, paid: 94 },
        { name: "sol", owes: 53, paid: 0 },
        { name: "mika", owes: 53, paid: 0 },
      ],
    },
  },
  {
    id: "chore-wheel",
    type: "wheel",
    x: 660, y: 56, w: 280, h: 330, z: 3, rotate: -1,
    data: {
      title: "who does the bins",
      tone: "mint",
      slices: [
        { id: "a", label: "ade" },
        { id: "b", label: "sol" },
        { id: "c", label: "mika" },
        { id: "d", label: "bree" },
      ],
      spinNonce: 0,
      resultIndex: 0,
      spunBy: "",
    },
  },
  {
    id: "spirit-tp",
    type: "spiritBoard",
    x: 964, y: 56, w: 340, h: 400, z: 3, rotate: 1,
    data: {
      question: "who's buying the toilet paper?",
      answers: [
        { id: "a", label: "ade" },
        { id: "b", label: "sol" },
        { id: "c", label: "mika" },
        { id: "d", label: "bree" },
      ],
    },
  },
  {
    id: "house-jokes",
    type: "jokeRegistry",
    x: 1328, y: 56, w: 300, h: 200, z: 2, rotate: -1,
    data: {
      title: "house lore",
      jokes: [
        { text: "the leftovers were a sacrifice", votes: 4 },
        { text: "sol's 'quick' shower", votes: 3 },
        { text: "who put the fork in the plant", votes: 2 },
      ],
    },
  },
  {
    id: "chore-streak",
    type: "checkIn",
    x: 48, y: 290, w: 600, h: 420, z: 2,
    data: {
      title: "chore streak",
      kind: "done",
      unit: "chores",
      get start() {
        return isoDaysFromNow(-3);
      },
      days: 7,
      get revealAt() {
        return `${isoDaysFromNow(4)}T09:00`;
      },
      people: [
        { name: "ade", color: "#ff7a3d" },
        { name: "sol", color: "#13b8a6" },
        { name: "mika", color: "#e63da8" },
        { name: "bree", color: "#7c5cff" },
      ],
      logs: {
        ade: row(7, [1, 1, 1, 1]),
        sol: row(7, [1, null, 1, 1]),
        mika: row(7, [1, 1, null, null]),
        bree: row(7, [1, 1, 1, null]),
      },
    },
  },
  {
    id: "chore-standings",
    type: "standings",
    x: 672, y: 470, w: 372, h: 430, z: 2, rotate: 0.8,
    data: { title: "chore standings", source: "chore-streak", stake: "last place does the bathroom, no trades" },
  },
  {
    id: "house-dinner",
    type: "availability",
    x: 1068, y: 490, w: 460, h: 250, z: 2,
    data: {
      title: "house dinner",
      tone: "sky",
      best: "sat",
      days: ["wed", "thu", "fri", "sat", "sun"],
      members: [
        { name: "ade", slots: [false, true, false, true, true] },
        { name: "sol", slots: [false, false, true, true, false] },
        { name: "mika", slots: [true, false, false, true, true] },
        { name: "bree", slots: [false, true, true, true, false] },
      ],
    },
  },
  {
    id: "playlist",
    type: "y2kPlayer",
    x: 48, y: 740, w: 300, h: 250, z: 3, rotate: -1,
    data: { title: "profile song" },
  },
];

// -------------------------------------------------------- across the water

const WATER_MEMBERS: SpaceMember[] = [mk("nia", "#13b8a6", true), mk("jonah", "#3d6eff", false), mk("ama", "#ff7a3d", true)];

const WATER_WIDGETS: Widget[] = [
  {
    id: "clocks",
    type: "dualClock",
    x: 48, y: 56, w: 340, h: 150, z: 3,
    data: {
      title: "lagos / lisbon",
      left: { label: "lagos", tz: "Africa/Lagos" },
      right: { label: "lisbon", tz: "Europe/Lisbon" },
    },
  },
  {
    id: "colouring",
    type: "cozyColor",
    x: 48, y: 230, w: 560, h: 500, z: 2,
    data: { title: "same moon, both windows", src: "" },
  },
  {
    id: "next-visit",
    type: "countdown",
    x: 632, y: 56, w: 190, h: 250, z: 3, rotate: -1.6,
    data: {
      event: "jonah lands in lagos",
      get targetDate() {
        return isoDaysFromNow(21);
      },
      get startDate() {
        return isoDaysFromNow(-40);
      },
      hyped: ["nia", "jonah", "ama"],
    },
  },
  {
    id: "daily-q",
    type: "dailyQ",
    x: 846, y: 56, w: 290, h: 238, z: 3,
    data: {
      question: "what did you see today that you wanted to show the other one?",
      tone: "butter",
      streak: 31,
      waitingOn: ["ama"],
      answers: [
        { name: "nia", text: "a man carrying a whole sofa on a bike" },
        { name: "jonah", text: "a tram that was somehow exactly on time", reactions: { "\u2764\uFE0F": ["nia"] } },
      ],
      history: [
        {
          day: "yesterday",
          question: "what's for dinner on your side?",
          topAnswer: { name: "nia", text: "jollof, obviously. you?" },
          count: 3,
        },
      ],
    },
  },
  {
    id: "notes-wall",
    type: "messageWall",
    x: 632, y: 380, w: 300, h: 260, z: 2,
    data: {
      title: "left on the other side",
      messages: [
        { from: "jonah", text: "landed safe, i mean in the group chat, not the airport. yet" },
        { from: "nia", text: "the plant you left is thriving. i am not." },
        { from: "ama", text: "i will be in the middle of you both at the airport" },
      ],
    },
  },
  {
    id: "playlist",
    type: "y2kPlayer",
    x: 956, y: 380, w: 300, h: 250, z: 3, rotate: 1,
    data: { title: "profile song" },
  },
];

// ---------------------------------------------------------- the night shift

const NIGHT_MEMBERS: SpaceMember[] = [
  mk("ivy", "#c6f750", true),
  mk("bao", "#ff7a3d", true),
  mk("reza", "#3d6eff", true),
  mk("lune", "#e63da8", false),
  mk("otto", "#13b8a6", false),
];

const NIGHT_WIDGETS: Widget[] = [
  {
    id: "next-read",
    type: "poll",
    x: 48, y: 56, w: 250, h: 230, z: 4, rotate: 1.2,
    data: {
      question: "next read?",
      options: [
        { id: "a", label: "a field guide to flaky tests", votes: 2, total: 5, voters: ["ivy", "bao"] },
        { id: "b", label: "why queues only ever grow", votes: 1, total: 5, voters: ["reza"] },
        { id: "c", label: "on naming things badly", votes: 1, total: 5, voters: ["lune"] },
      ],
      waitingOn: ["otto"],
      needs: 3,
      get closesAt() {
        return `${isoDaysFromNow(2)}T20:00`;
      },
    },
  },
  {
    id: "decision",
    type: "decision",
    x: 320, y: 56, w: 320, h: 190, z: 3, rotate: -1,
    data: {
      title: "we meet thursday, 9pm",
      detail: "after the on-call handoff. cameras optional, snacks not.",
      author: "reza",
      source: "from the thread",
      tone: "lime",
    },
  },
  {
    id: "takeaway",
    type: "quote",
    x: 664, y: 56, w: 230, h: 120, z: 3, rotate: 1.5,
    data: {
      text: "a retry is a loan against the system's future patience",
      author: "bao",
      week: "the one takeaway",
    },
  },
  {
    id: "daily-q",
    type: "dailyQ",
    x: 1000, y: 56, w: 290, h: 238, z: 3,
    data: {
      question: "this week: 'the quiet cost of retries'. where did the author lose you?",
      tone: "butter",
      streak: 6,
      waitingOn: ["lune", "otto"],
      answers: [
        { name: "ivy", text: "the jitter section. i wanted a graph and got a metaphor" },
        { name: "bao", text: "nowhere, and that worries me", reactions: { "\u{1F602}": ["reza", "ivy"] } },
        { name: "reza", text: "the claim that backoff is 'basically free'" },
      ],
      history: [
        {
          day: "last week",
          question: "which assumption in the piece would you test first?",
          topAnswer: { name: "lune", text: "that the queue was ever empty to begin with" },
          count: 5,
        },
      ],
    },
  },
  {
    id: "reading-schedule",
    type: "itinerary",
    x: 664, y: 200, w: 310, h: 190, z: 2, rotate: 1,
    data: {
      title: "reading schedule",
      days: [
        { day: "mon", plan: "first pass, no notes" },
        { day: "wed", plan: "second pass, mark the bits you'd argue with" },
        { day: "thu 9pm", plan: "we argue about it" },
      ],
    },
  },
  {
    id: "reactions",
    type: "messageWall",
    x: 48, y: 320, w: 300, h: 260, z: 2,
    data: {
      title: "hot takes, cooled",
      messages: [
        { from: "otto", text: "section 3 is the whole paper" },
        { from: "lune", text: "i would have cut section 3" },
        { from: "ivy", text: "both can be true" },
      ],
    },
  },
  {
    id: "pages",
    type: "checkIn",
    x: 372, y: 420, w: 600, h: 420, z: 2,
    data: {
      title: "pages read this week",
      kind: "number",
      unit: "pages",
      get start() {
        return isoDaysFromNow(-3);
      },
      days: 7,
      get revealAt() {
        return `${isoDaysFromNow(4)}T09:00`;
      },
      goal: 250,
      people: [
        { name: "ivy", color: "#c6f750" },
        { name: "bao", color: "#ff7a3d" },
        { name: "reza", color: "#3d6eff" },
        { name: "lune", color: "#e63da8" },
        { name: "otto", color: "#13b8a6" },
      ],
      logs: {
        ivy: row(7, [12, 8, 15, 10]),
        bao: row(7, [20, 0, 18, 6]),
        reza: row(7, [5, 9, 4, null]),
        lune: row(7, [0, 14, 11, null]),
        otto: row(7, [3, null, null, null]),
      },
    },
  },
  {
    id: "pages-standings",
    type: "standings",
    x: 996, y: 400, w: 372, h: 430, z: 2, rotate: -0.8,
    data: { title: "reading standings", source: "pages", stake: "last place writes the one-paragraph summary" },
  },
  {
    id: "playlist",
    type: "y2kPlayer",
    x: 48, y: 610, w: 300, h: 250, z: 3, rotate: -1,
    data: { title: "profile song" },
  },
];

// ------------------------------------------------------------------ meta

const SPACES_META: SpaceMeta[] = [
  {
    id: "flat-4b",
    name: "flat 4b",
    color: "#ff9f1c",
    icon: "\u{1F9F9}",
    activity: false,
    kind: "ongoing",
    tagline: "rent, chores, and who ate the leftovers",
    preview: "bills split, bins owed",
    showcase: "house money + chores: a split receipt, a wheel, a spirit board",
  },
  {
    id: "across-the-water",
    name: "across the water",
    color: "#2ec4b6",
    icon: "\u{1F30A}",
    activity: false,
    kind: "ongoing",
    tagline: "two time zones, one page",
    preview: "one postcard, half coloured",
    showcase: "distance: two clocks, a shared postcard, a sealed letter",
  },
  {
    id: "night-shift",
    name: "the night shift",
    color: "#b86bff",
    icon: "\u{1F989}",
    activity: false,
    kind: "ongoing",
    tagline: "we read it so we can argue about it",
    preview: "next read: vote open",
    showcase: "a reading club: polls, a discussion q, standings, one takeaway",
  },
];

const BY_SLUG: Record<string, { members: SpaceMember[]; widgets: Widget[] }> = {
  "flat-4b": { members: FLAT_MEMBERS, widgets: FLAT_WIDGETS },
  "across-the-water": { members: WATER_MEMBERS, widgets: WATER_WIDGETS },
  "night-shift": { members: NIGHT_MEMBERS, widgets: NIGHT_WIDGETS },
};

export const TOUR_SPACES: SpaceMeta[] = SPACES_META;

export const TOUR_SPACES_BY_ID: Record<string, Space> = Object.fromEntries(
  SPACES_META.map((meta) => [meta.id, { ...meta, ...BY_SLUG[meta.id] }]),
);

export const TOUR_CURSORS: Record<string, { name: string; color: string; x: number; y: number }[]> = {
  "flat-4b": [
    { name: "sol", color: "#13b8a6", x: 760, y: 250 },
    { name: "bree", color: "#7c5cff", x: 1100, y: 300 },
  ],
  "across-the-water": [
    { name: "nia", color: "#13b8a6", x: 320, y: 420 },
    { name: "ama", color: "#ff7a3d", x: 760, y: 200 },
  ],
  "night-shift": [
    { name: "ivy", color: "#c6f750", x: 180, y: 200 },
    { name: "reza", color: "#3d6eff", x: 520, y: 120 },
  ],
};

// ----------------------------------------------------------------- extras

/** A region of the shared postcard (cozyColorArt.ts ids) already coloured by someone. */
export type PaintPlan = { region: string; by: string };

export type TourExtras = {
  skin: string;
  song: { url: string; title: string };
  pet: DemoPetState;
  /** buddy list for visits:seedDemo */
  away: Record<string, string>;
  idle?: string;
  offline: string[];
  /** a sealed letter that opens `openInDays` from the seed (letters table + its envelope card) */
  letter?: { from: string; text: string; openInDays: number; x: number; y: number };
  /** the shared postcard starts part coloured; `widget` is the cozyColor card's id */
  paint?: { widget: string; marks: PaintPlan[] };
};

export const TOUR_EXTRAS: Record<string, TourExtras> = {
  "flat-4b": {
    skin: "coven",
    song: { url: "/music/crypt-arcade.wav", title: "crypt arcade" },
    pet: "okay",
    away: { mika: "at the laundrette, back by 8" },
    idle: "sol",
    offline: ["mika"],
  },
  "across-the-water": {
    skin: "seance",
    song: { url: "/music/moth-hour.wav", title: "moth hour" },
    pet: "fading",
    away: { jonah: "asleep. it's 1am here. leave a note" },
    offline: ["jonah"],
    letter: {
      from: "jonah",
      text: "if you're reading this, i'm on the plane. i packed the good coffee and the ugly scarf you like. see you at arrivals.",
      openInDays: 21,
      x: 632,
      y: 670,
    },
    paint: {
      widget: "colouring",
      marks: [
        { region: "sky", by: "jonah" },
        { region: "moon", by: "nia" },
        { region: "crater-1", by: "nia" },
        { region: "crater-2", by: "nia" },
        { region: "star-1", by: "jonah" },
        { region: "star-2", by: "jonah" },
        { region: "star-3", by: "ama" },
        { region: "cloud-left", by: "nia" },
        { region: "cloud-right", by: "jonah" },
        { region: "peak-1", by: "jonah" },
        { region: "peak-2", by: "jonah" },
        { region: "hill-left", by: "nia" },
        { region: "river", by: "ama" },
        { region: "house-left-body", by: "nia" },
        { region: "house-left-roof", by: "nia" },
        { region: "house-left-window", by: "nia" },
        { region: "house-right-body", by: "jonah" },
        { region: "house-right-window", by: "jonah" },
        { region: "pine-1", by: "ama" },
      ],
    },
  },
  "night-shift": {
    skin: "moth",
    song: { url: "/music/slow-candle.wav", title: "slow candle" },
    pet: "thriving",
    away: { lune: "reading section 3 again" },
    idle: "otto",
    offline: ["lune", "otto"],
  },
};
