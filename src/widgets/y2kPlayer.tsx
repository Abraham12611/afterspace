import type { CSSProperties } from "react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Widget } from "../data/types";
import { getDataMode } from "../live/dataMode";
import { useLiveSpaceId } from "../live/useLiveSpaceId";
import { useProfileSong } from "../live/profileSong";
import { BUNDLED_TRACKS, formatTime, progressOf, titleFor } from "../lib/song";
import "../styles/y2k-player.css";

/**
 * F3: the space's profile song as a small retro player (one per space). Pick the song in the
 * space settings; it never autoplays and each person plays it for themselves.
 */
type Props = { widget: Widget; style?: CSSProperties; spaceId?: string };

export function Y2kPlayerWidget(props: Props) {
  if (getDataMode() === "mock" || !props.spaceId) {
    return <PlayerView style={props.style} title={titleFor(BUNDLED_TRACKS[0].url)} playing={false} current={0} duration={0} onToggle={() => {}} onSeek={() => {}} demo />;
  }
  return <LivePlayer {...props} spaceId={props.spaceId} />;
}

function LivePlayer({ style, spaceId }: Props & { spaceId: string }) {
  const liveId = useLiveSpaceId(spaceId);
  const song = useQuery(api.spaces.song, liveId ? { spaceId: liveId } : "skip");
  const p = useProfileSong(song?.url);
  return (
    <PlayerView
      style={style}
      title={song?.title ?? ""}
      playing={p.playing}
      error={p.error}
      current={p.current}
      duration={p.duration}
      onToggle={p.toggle}
      onSeek={p.seek}
    />
  );
}

function PlayerView({
  style, title, playing, current, duration, onToggle, onSeek, error, demo,
}: {
  style?: CSSProperties; title: string; playing: boolean; current: number; duration: number;
  onToggle: () => void; onSeek: (fraction: number) => void; error?: boolean; demo?: boolean;
}) {
  const empty = !title;
  return (
    <section className={`widget-shell widget-y2k${playing ? " is-playing" : ""}`} style={style} aria-label="profile song player">
      <header className="y2k-bar">
        <span className="y2k-led" aria-hidden="true" />
        <span className="y2k-brand">profile song</span>
      </header>
      <div className="y2k-screen">
        <p className="y2k-track" title={title}>
          <span>{empty ? "no song yet" : error ? "can't play this one" : title}</span>
        </p>
        <div className="y2k-eq" aria-hidden="true">
          {Array.from({ length: 12 }, (_, i) => (
            <i key={i} style={{ "--i": i } as CSSProperties} />
          ))}
        </div>
        <p className="y2k-time" aria-hidden="true">
          {formatTime(current)} / {duration ? formatTime(duration) : "-:--"}
        </p>
      </div>
      <input
        className="y2k-scrub"
        type="range"
        min={0}
        max={1000}
        value={Math.round(progressOf(current, duration) * 1000)}
        disabled={empty || !duration}
        aria-label="song position"
        onChange={(e) => onSeek(Number(e.target.value) / 1000)}
      />
      <div className="y2k-controls">
        <button type="button" className="y2k-play" onClick={onToggle} disabled={empty || demo} aria-pressed={playing}>
          <span aria-hidden="true">{playing ? "❚❚" : "▶"}</span> {playing ? "pause" : "play"}
        </button>
        <p className="y2k-hint">{empty ? "pick one in space settings" : "just for you, tap to play"}</p>
      </div>
    </section>
  );
}
