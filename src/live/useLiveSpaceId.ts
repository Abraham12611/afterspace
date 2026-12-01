import { useQuery } from "convex-helpers/react/cache";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";

/**
 * Cards receive the space's slug as `spaceId` (threads and the mock board key on it). Live features that call
 * Convex need the real document id. This resolves it from the same cached board subscription the page already
 * holds (same query + args), so it costs no extra query. Undefined until the board has loaded.
 */
export function useLiveSpaceId(slug: string | undefined): Id<"spaces"> | undefined {
  const board = useQuery(api.spaces.getSpaceWithWidgets, slug ? { slug } : "skip");
  return board?.space?._id;
}
