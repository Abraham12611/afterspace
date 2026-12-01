/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as activity from "../activity.js";
import type * as admin from "../admin.js";
import type * as ai from "../ai.js";
import type * as auth from "../auth.js";
import type * as checkIns from "../checkIns.js";
import type * as choiceVotes from "../choiceVotes.js";
import type * as crons from "../crons.js";
import type * as edits from "../edits.js";
import type * as familiar from "../familiar.js";
import type * as games from "../games.js";
import type * as guard from "../guard.js";
import type * as http from "../http.js";
import type * as leases from "../leases.js";
import type * as letters from "../letters.js";
import type * as links from "../links.js";
import type * as messages from "../messages.js";
import type * as migrations from "../migrations.js";
import type * as openrouter from "../openrouter.js";
import type * as paint from "../paint.js";
import type * as photos from "../photos.js";
import type * as presence from "../presence.js";
import type * as puzzles from "../puzzles.js";
import type * as rateLimits from "../rateLimits.js";
import type * as recap from "../recap.js";
import type * as receipts from "../receipts.js";
import type * as rightOfWay from "../rightOfWay.js";
import type * as roomBrief from "../roomBrief.js";
import type * as roomPresence from "../roomPresence.js";
import type * as seance from "../seance.js";
import type * as seat from "../seat.js";
import type * as seed from "../seed.js";
import type * as spaces from "../spaces.js";
import type * as spiritBoard from "../spiritBoard.js";
import type * as staticHosting from "../staticHosting.js";
import type * as stats from "../stats.js";
import type * as tables_after from "../tables/after.js";
import type * as tables_games from "../tables/games.js";
import type * as tables_haunt from "../tables/haunt.js";
import type * as tables_mail from "../tables/mail.js";
import type * as tables_post from "../tables/post.js";
import type * as tables_rightOfWay from "../tables/rightOfWay.js";
import type * as tables_rooms from "../tables/rooms.js";
import type * as tables_social from "../tables/social.js";
import type * as tables_voice from "../tables/voice.js";
import type * as top8 from "../top8.js";
import type * as visits from "../visits.js";
import type * as voiceBuild from "../voiceBuild.js";
import type * as votes from "../votes.js";
import type * as waitlist from "../waitlist.js";
import type * as widgetData from "../widgetData.js";
import type * as widgets from "../widgets.js";
import type * as work from "../work.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  activity: typeof activity;
  admin: typeof admin;
  ai: typeof ai;
  auth: typeof auth;
  checkIns: typeof checkIns;
  choiceVotes: typeof choiceVotes;
  crons: typeof crons;
  edits: typeof edits;
  familiar: typeof familiar;
  games: typeof games;
  guard: typeof guard;
  http: typeof http;
  leases: typeof leases;
  letters: typeof letters;
  links: typeof links;
  messages: typeof messages;
  migrations: typeof migrations;
  openrouter: typeof openrouter;
  paint: typeof paint;
  photos: typeof photos;
  presence: typeof presence;
  puzzles: typeof puzzles;
  rateLimits: typeof rateLimits;
  recap: typeof recap;
  receipts: typeof receipts;
  rightOfWay: typeof rightOfWay;
  roomBrief: typeof roomBrief;
  roomPresence: typeof roomPresence;
  seance: typeof seance;
  seat: typeof seat;
  seed: typeof seed;
  spaces: typeof spaces;
  spiritBoard: typeof spiritBoard;
  staticHosting: typeof staticHosting;
  stats: typeof stats;
  "tables/after": typeof tables_after;
  "tables/games": typeof tables_games;
  "tables/haunt": typeof tables_haunt;
  "tables/mail": typeof tables_mail;
  "tables/post": typeof tables_post;
  "tables/rightOfWay": typeof tables_rightOfWay;
  "tables/rooms": typeof tables_rooms;
  "tables/social": typeof tables_social;
  "tables/voice": typeof tables_voice;
  top8: typeof top8;
  visits: typeof visits;
  voiceBuild: typeof voiceBuild;
  votes: typeof votes;
  waitlist: typeof waitlist;
  widgetData: typeof widgetData;
  widgets: typeof widgets;
  work: typeof work;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  staticHosting: import("@convex-dev/static-hosting/_generated/component.js").ComponentApi<"staticHosting">;
  migrations: import("@convex-dev/migrations/_generated/component.js").ComponentApi<"migrations">;
  pollTallies: import("@convex-dev/aggregate/_generated/component.js").ComponentApi<"pollTallies">;
  memberCounts: import("@convex-dev/aggregate/_generated/component.js").ComponentApi<"memberCounts">;
  shardedCounter: import("@convex-dev/sharded-counter/_generated/component.js").ComponentApi<"shardedCounter">;
  rateLimiter: import("@convex-dev/rate-limiter/_generated/component.js").ComponentApi<"rateLimiter">;
  actionRetrier: import("@convex-dev/action-retrier/_generated/component.js").ComponentApi<"actionRetrier">;
  workpool: import("@convex-dev/workpool/_generated/component.js").ComponentApi<"workpool">;
  workflow: import("@convex-dev/workflow/_generated/component.js").ComponentApi<"workflow">;
  presence: import("@convex-dev/presence/_generated/component.js").ComponentApi<"presence">;
  authWellKnown: import("../components/authWellKnown/_generated/component.js").ComponentApi<"authWellKnown">;
};
