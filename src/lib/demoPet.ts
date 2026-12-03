/**
 * Demo pets: the events that put a seeded pet in a chosen state right now. Pure: the caller passes `now` and the
 * members' ids. Health is worked out from these by `health()` in familiar.ts, so each recipe is checked by a test
 * (demoPet.test.ts) instead of trusted.
 */
import { HOUR_MS, type PetEvent, type PetState } from "./familiar";

/** The states a demo can ask for (a dead pet is a tombstone, built elsewhere). */
export type DemoPetState = Exclude<PetState, "dead">;

/** Events (oldest first) that score in the band of `state`. `ids` are member user ids, at least one. */
export function demoEvents(state: DemoPetState, now: number, ids: readonly string[]): PetEvent[] {
  const at = (hoursAgo: number) => now - hoursAgo * HOUR_MS;
  const first = ids[0];
  const some = ids.slice(0, 3);
  switch (state) {
    case "thriving":
      return [
        { kind: "hatch", at: at(8) },
        { kind: "card", at: at(3), by: first },
        { kind: "card", at: at(1), by: ids[1] ?? first },
        { kind: "vote", at: at(2), by: first },
        { kind: "checkin", at: at(1), by: ids[1] ?? first },
        ...ids.slice(0, 5).map((by): PetEvent => ({ kind: "present", at: at(1), by })),
      ];
    case "okay":
      return [
        { kind: "hatch", at: at(30) },
        { kind: "card", at: at(6), by: first },
        { kind: "vote", at: at(10), by: ids[1] ?? first },
        ...ids.slice(0, 2).map((by): PetEvent => ({ kind: "present", at: at(4), by })),
      ];
    case "hungry":
      return [
        { kind: "hatch", at: at(60) },
        { kind: "card", at: at(20), by: first },
        ...some.map((by): PetEvent => ({ kind: "present", at: at(30), by })),
      ];
    case "fading":
      return [
        { kind: "hatch", at: at(62) },
        { kind: "present", at: at(40), by: first },
      ];
  }
}

/** When the pet was born: its hatch event. */
export function bornAtOf(events: readonly PetEvent[], fallback: number): number {
  return events.find((e) => e.kind === "hatch")?.at ?? fallback;
}
