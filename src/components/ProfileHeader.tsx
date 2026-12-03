import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref } from "react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { useProfileSong } from "../live/profileSong";
import { useHeaderCollapse } from "../live/useHeaderCollapse";
import { FamiliarPet } from "./FamiliarPet";
import { MemberFace } from "./MemberFace";
import "../styles/y2k-player.css";

/**
 * The profile header band at the top of a space (P2.4, docs/plan/02-design/layout-changes.md):
 * wordmark, the space's name and mood line, its pet, Top 8, a visitor counter and the
 * profile song. Real Top 8, visitors and song arrive in P3; until then Top 8 is the
 * space's member list, the counter is the local demo count, and the song is a slot.
 *
 * `SpaceHeader` (Canvas.tsx) renders this and passes its own handles (edit, grimoire
 * door) and side (presence, add, invite), so the invite logic stays where it was.
 */
export type ProfileFace = { key: string; name: string; emoji?: string; color?: string; avatarUrl?: string; /** why they are in your top 8: "3 polls together" */ why?: string };

const TOP_SLOTS = 8;

function counterDigits(n: number) {
  return String(Math.max(0, Math.floor(n))).padStart(6, "0").slice(-6);
}

export function ProfileHeader({
  headerRef,
  entering = false,
  name,
  kind,
  tagline,
  top8,
  visitors,
  visitorsDetail,
  onGuestbook,
  live,
  handles,
  side,
}: {
  /** a real space: the header shows its live pet and profile song (without it, the static mock) */
  live?: { spaceId: string; slug: string };
  headerRef?: Ref<HTMLDivElement>;
  entering?: boolean;
  name: string;
  kind?: string;
  tagline?: string;
  top8: ProfileFace[];
  visitors: number;
  /** "5 people" under the digits, for the title and screen readers */
  visitorsDetail?: string;
  /** opens the guestbook (the space chat); the button only shows when this is given */
  onGuestbook?: () => void;
  /** quiet chips under the name: edit, the grimoire */
  handles?: ReactNode;
  /** who's here and the header actions (add, invite) */
  side?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useHeaderCollapse();
  const [picked, setPicked] = useState<string | null>(null);
  const top8Ref = useRef<HTMLElement>(null);
  const faces = top8.slice(0, TOP_SLOTS);
  const pickedFace = faces.find((face) => face.key === picked);
  useEffect(() => {
    if (!picked) return;
    const close = (event: PointerEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent) {
        if (event.key === "Escape") setPicked(null);
      } else if (!top8Ref.current?.contains(event.target as Node)) setPicked(null);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [picked]);
  const empty = Math.max(0, TOP_SLOTS - faces.length);
  const digits = counterDigits(visitors);

  return (
    <div
      ref={headerRef}
      className={`space-header profile-header ${entering ? "is-entering" : ""} ${open ? "is-open" : ""} ${collapsed ? "is-collapsed" : ""}`}
    >
      <button
        type="button"
        className="profile-collapse"
        onClick={() => setCollapsed(!collapsed)}
        aria-expanded={!collapsed}
        aria-label={collapsed ? "show the space header" : "hide the space header"}
        title={collapsed ? "show the header" : "hide the header"}
      >
        <svg viewBox="0 0 12 12" aria-hidden="true">
          <path d={collapsed ? "M2.5 4.5 6 8l3.5-3.5" : "M2.5 7.5 6 4l3.5 3.5"} />
        </svg>
      </button>
      <a className="profile-wordmark" href="#/about" aria-label="about afterspace">
        <img src="/brand/wordmark-96.png" alt="afterspace" width={113} height={24} />
      </a>

      <div className="space-title-block profile-id">
        {live ? (
          <span className="profile-pet profile-pet-live">
            <FamiliarPet spaceId={live.spaceId as Id<"spaces">} slug={live.slug} compact />
          </span>
        ) : (
          <img className="profile-pet" src="/mascots/wisp-thriving.png" alt="" width={56} height={56} />
        )}
        <div className="profile-id-text">
          {kind && (
            <div className="space-meta">
              <span className="space-kind">{kind}</span>
            </div>
          )}
          <div className="space-title-row">
            <h1>
              <span className="space-title-text">{name}</span>
            </h1>
          </div>
          <p className="profile-mood">
            <span className="profile-mood-label">mood:</span> {tagline || "here, mostly"}
          </p>
          {handles && <div className="space-title-handles">{handles}</div>}
        </div>
        <button
          type="button"
          className="profile-more"
          aria-expanded={open}
          aria-controls="profile-extras"
          onClick={() => setOpen((value) => !value)}
        >
          <span className="sr-only">{open ? "hide top 8 and visitors" : "show top 8 and visitors"}</span>
          <span aria-hidden="true">{open ? "▴" : "▾"}</span>
        </button>
      </div>

      <div className="profile-extras" id="profile-extras">
        <section className="profile-top8" aria-label="top 8" ref={top8Ref}>
          <h2 className="profile-label">top 8</h2>
          <ol>
            {faces.map((face, index) => {
              const inner = (
                <>
                  <MemberFace name={face.name} emoji={face.emoji} color={face.color} avatarUrl={face.avatarUrl} size="sm" />
                  <span className="profile-top8-name">{face.name.toLowerCase()}</span>
                </>
              );
              return (
                <li key={face.key} style={{ "--i": index } as CSSProperties}>
                  {face.why ? (
                    <button
                      type="button"
                      className="profile-top8-face"
                      aria-expanded={picked === face.key}
                      aria-label={`${face.name}: ${face.why}`}
                      onClick={() => setPicked((current) => (current === face.key ? null : face.key))}
                    >
                      {inner}
                    </button>
                  ) : (
                    inner
                  )}
                </li>
              );
            })}
            {Array.from({ length: empty }, (_, index) => (
              <li key={`empty-${index}`} className="is-empty" aria-hidden="true">
                <span className="profile-top8-slot" />
              </li>
            ))}
          </ol>
          {pickedFace?.why && (
            <p className="profile-top8-why" role="status">
              <b>{pickedFace.name.toLowerCase()}</b> {pickedFace.why}
            </p>
          )}
        </section>

        <div className="profile-counters">
          <div className="profile-visitors" role="img" aria-label={`${visitors} visits${visitorsDetail ? `, ${visitorsDetail}` : ""}`} title={visitorsDetail}>
            <span className="profile-label" aria-hidden="true">visitors</span>
            <span className="profile-visitors-digits font-pixel" aria-hidden="true">
              {digits.split("").map((digit, index) => (
                <i key={index}>{digit}</i>
              ))}
            </span>
          </div>
          <div className="profile-counter-actions">
            {onGuestbook && (
              <button type="button" className="profile-guestbook" onClick={onGuestbook}>
                <span aria-hidden="true">✎</span> sign the guestbook
              </button>
            )}
            {live ? (<ProfileSongButton spaceId={live.spaceId as Id<"spaces">} />) : (<button type="button" className="profile-song" aria-disabled="true" title="profile songs arrive soon"><span aria-hidden="true">♪</span> no song yet</button>)}
          </div>
        </div>
      </div>

      {side && <div className="space-header-side">{side}</div>}
    </div>
  );
}

/** F3: the header ♪ button plays and pauses the space's profile song (the same one the y2k player card plays). */
function ProfileSongButton({ spaceId }: { spaceId: Id<"spaces"> }) {
  const song = useQuery(api.spaces.song, { spaceId });
  const p = useProfileSong(song?.url);
  if (!song) {
    return (
      <button type="button" className="profile-song" aria-disabled="true" title="pick a song in the space settings">
        <span aria-hidden="true">♪</span> no song yet
      </button>
    );
  }
  return (
    <button
      type="button"
      className={`profile-song is-live${p.playing ? " is-playing" : ""}`}
      onClick={p.toggle}
      aria-pressed={p.playing}
      aria-label={`${p.playing ? "pause" : "play"} ${song.title}`}
      title={p.error ? "can't play this one" : undefined}
    >
      <span aria-hidden="true">{p.playing ? "❚❚" : "♪"}</span> {song.title}
    </button>
  );
}
