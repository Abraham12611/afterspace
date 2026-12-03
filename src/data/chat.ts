export type ChatMessage = {
  id: string;
  from: string;
  fromColor?: string;
  fromEmoji?: string;
  fromAvatarUrl?: string;
  text: string;
  time: string;
  promotable?: boolean;
  /** System lines ("● you're in") land in the stream without an author row. */
  kind?: "system";
};

export type ChatThread = {
  widgetId: string;
  label: string;
  messages: ChatMessage[];
  /** Something you haven't seen — the chip shows its count. Read chips collapse to a dot. */
  unread?: boolean;
};

export const GLOBAL_THREAD: ChatThread = {
  widgetId: "global",
  label: "everyone",
  messages: [
    { id: "g1", from: "wren", text: "ok wait the movie poll is open", time: "2m" },
    { id: "g2", from: "theo", text: "claiming candles !!", time: "1m" },
    {
      id: "g3",
      from: "priya",
      text: "let's do 7pm at my place",
      time: "now",
      promotable: true,
    },
  ],
};

export const COVEN_WIDGET_THREADS: Record<string, ChatThread> = {
  "poll-movie": {
    widgetId: "poll-movie",
    label: "movie night pick?",
    unread: true,
    messages: [
      { id: "p1", from: "wren", text: "hill house or riot", time: "5m" },
      { id: "p2", from: "dante", text: "practical magic voters assemble", time: "3m" },
      { id: "p3", from: "theo", text: "i changed my vote lol", time: "1m" },
    ],
  },
  countdown: {
    widgetId: "countdown",
    label: "9 days left",
    messages: [
      { id: "c1", from: "juno", text: "that's a saturday right", time: "1h" },
      { id: "c2", from: "priya", text: "yep, soup weather", time: "45m" },
    ],
  },
  potluck: {
    widgetId: "potluck",
    label: "who's bringing what",
    messages: [
      { id: "k1", from: "theo", text: "i've got the candles", time: "2h" },
      { id: "k2", from: "kai", text: "someone take dessert, please", time: "1h" },
    ],
  },
};

const thread = (widgetId: string, label: string, messages: [string, string, string][], unread?: boolean): ChatThread => ({
  widgetId,
  label,
  ...(unread ? { unread } : {}),
  messages: messages.map(([from, text, time], i) => ({ id: `${widgetId}-${i}`, from, text, time })),
});

/** The newer tour spaces' threads: the group line ("global") and a few per-card threads, keyed by card id. */
const TOUR_CHAT: Record<string, { global: ChatThread; cards: Record<string, ChatThread> }> = {
  "flat-4b": {
    global: thread("global", "everyone", [
      ["bree", "the wifi bill is on the page, go look", "9m"],
      ["sol", "i did the bins!! it counts!!", "4m"],
      ["ade", "somebody ate the leftovers and i know who", "1m"],
    ]),
    cards: {
      bills: thread("bills", "groceries + wifi", [
        ["ade", "i fronted the shop, receipts in the drawer", "2h"],
        ["mika", "paying you friday, promise", "1h"],
      ], true),
      "spirit-tp": thread("spirit-tp", "who's buying the toilet paper?", [
        ["sol", "it was literally me last time", "30m"],
        ["bree", "the board will decide. the board is fair", "20m"],
      ]),
    },
  },
  "across-the-water": {
    global: thread("global", "everyone", [
      ["nia", "good morning from the wrong side of the map", "12m"],
      ["jonah", "it's evening here, i can see your moon", "6m"],
      ["ama", "you two are unbearable. i love it", "2m"],
    ]),
    cards: {
      "next-visit": thread("next-visit", "21 days left", [
        ["nia", "i have started cleaning. that's how serious it is", "3h"],
        ["jonah", "bringing the ugly scarf", "2h"],
      ], true),
      colouring: thread("colouring", "same moon, both windows", [
        ["ama", "i did a river. do not touch the river", "1h"],
      ]),
    },
  },
  "night-shift": {
    global: thread("global", "everyone", [
      ["reza", "poll's up. please vote before thursday", "20m"],
      ["ivy", "i read the whole thing twice and i'm still annoyed", "9m"],
      ["bao", "good. annoyed is the point", "3m"],
    ]),
    cards: {
      "next-read": thread("next-read", "next read?", [
        ["lune", "flaky tests, finally. i have opinions", "1h"],
        ["otto", "give me until tomorrow, still reading this week's", "40m"],
      ], true),
      "daily-q": thread("daily-q", "where did the author lose you?", [
        ["ivy", "bao, how are you fine with the jitter section", "15m"],
        ["bao", "it's a hand wave but it's a good hand wave", "10m"],
      ]),
    },
  },
};

export function getThreadsForSpace(spaceId: string): Record<string, ChatThread> {
  return TOUR_CHAT[spaceId]?.cards ?? COVEN_WIDGET_THREADS;
}

export function getGlobalThread(spaceId: string): ChatThread {
  return TOUR_CHAT[spaceId]?.global ?? GLOBAL_THREAD;
}

export function getThread(spaceId: string, widgetId: string): ChatThread {
  if (widgetId === "global") return getGlobalThread(spaceId);
  const threads = getThreadsForSpace(spaceId);
  return (
    threads[widgetId] ?? {
      widgetId,
      label: widgetId,
      messages: [],
    }
  );
}

export function getCommentCount(spaceId: string, widgetId: string): number {
  return getThread(spaceId, widgetId).messages.length;
}
