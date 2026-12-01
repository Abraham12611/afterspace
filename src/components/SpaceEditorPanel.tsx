import { useEffect, useId, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { BUNDLED_TRACKS, isSongUrl } from "../lib/song";
import { SKINS } from "../lib/skins";
import {
  SPACE_ACCENTS,
  SPACE_THEME_PRESETS,
  type SpaceCustomization,
  type SpaceThemeId,
} from "../data/spaceThemes";

export function SpaceEditorPanel({
  value,
  onChange,
  onClose,
  onSave,
  liveSpaceId,
}: {
  /** a real space: shows the profile song picker (saved at once, for everyone) */
  liveSpaceId?: string;
  value: SpaceCustomization | null;
  onChange: (value: SpaceCustomization) => void;
  onClose: () => void;
  onSave: (value: SpaceCustomization) => void;
}) {
  const titleId = useId();

  useEffect(() => {
    if (!value) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, value]);

  if (!value) return null;

  const update = (patch: Partial<SpaceCustomization>) => {
    onChange({ ...value, ...patch });
  };

  return (
    <aside className="widget-editor-panel space-editor-panel" aria-labelledby={titleId}>
      <header className="widget-editor-header">
        <div>
          <span className="widget-editor-type">room mode</span>
          <h2 id={titleId}>edit this space</h2>
        </div>
        <button
          type="button"
          className="widget-editor-close"
          onClick={onClose}
          aria-label="Close space editor"
        >
          ×
        </button>
      </header>

      <form
        className="widget-editor-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (value.name.trim()) onSave({ ...value, name: value.name.trim() });
        }}
      >
        <div className="widget-editor-fields">
          <section className="space-editor-section">
            <h3>Identity</h3>
            <div className="space-editor-identity-row">
              <label className="widget-editor-field space-editor-icon-field">
                <span>Icon</span>
                <input
                  type="text"
                  value={value.icon}
                  maxLength={2}
                  onChange={(event) => update({ icon: event.target.value })}
                  aria-label="Space icon"
                />
              </label>
              <label className="widget-editor-field">
                <span>Space name</span>
                <input
                  type="text"
                  value={value.name}
                  onChange={(event) => update({ name: event.target.value })}
                  autoFocus
                />
              </label>
            </div>
            <label className="widget-editor-field">
              <span>Mood (one line under the name)</span>
              <input
                type="text"
                value={value.tagline}
                onChange={(event) => update({ tagline: event.target.value })}
              />
            </label>
            <fieldset className="space-kind-picker">
              <legend>Space type</legend>
              <div>
                {(["ongoing", "event"] as const).map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    className={value.kind === kind ? "is-selected" : ""}
                    onClick={() => update({ kind })}
                    aria-pressed={value.kind === kind}
                  >
                    {kind}
                  </button>
                ))}
              </div>
            </fieldset>
          </section>

          <section className="space-editor-section">
            <div className="space-editor-section-heading">
              <h3>Wallpaper</h3>
              <span>previewing live</span>
            </div>
            <div className="space-wallpaper-grid">
              {SPACE_THEME_PRESETS.map((theme) => (
                <button
                  key={theme.id}
                  type="button"
                  className={value.theme === theme.id ? "is-selected" : ""}
                  onClick={() => update({ theme: theme.id })}
                  aria-pressed={value.theme === theme.id}
                >
                  <span
                    className={`space-wallpaper-preview space-wallpaper-preview-${theme.id}`}
                    aria-hidden="true"
                  >
                    <i />
                    <i />
                    <i />
                  </span>
                  <strong>{theme.name}</strong>
                </button>
              ))}
            </div>
            <label className="space-custom-color">
              <span>
                <strong>Custom color</strong>
                <small>We’ll keep the title readable.</small>
              </span>
              <input
                type="color"
                value={value.customBackground}
                onChange={(event) =>
                  update({
                    theme: "custom" as SpaceThemeId,
                    customBackground: event.target.value,
                  })
                }
                aria-label="Custom background color"
              />
            </label>
          </section>

          {liveSpaceId && <SongSection spaceId={liveSpaceId as Id<"spaces">} />}
          {liveSpaceId && <SkinSection spaceId={liveSpaceId as Id<"spaces">} />}

          <section className="space-editor-section">
            <h3>Room accent</h3>
            <div className="space-accent-picker">
              {SPACE_ACCENTS.map((accent) => (
                <button
                  key={accent.value}
                  type="button"
                  className={value.accent === accent.value ? "is-selected" : ""}
                  style={{ backgroundColor: accent.value }}
                  onClick={() => update({ accent: accent.value })}
                  aria-label={`${accent.name} accent`}
                  aria-pressed={value.accent === accent.value}
                />
              ))}
            </div>
            <p className="space-editor-help">
              Accent color marks this room in the rail and highlights selected objects.
            </p>
          </section>
        </div>

        <footer className="widget-editor-actions">
          <button type="button" className="widget-editor-cancel" onClick={onClose}>
            keep as-is
          </button>
          <button type="submit" className="widget-editor-save" disabled={!value.name.trim()}>
            save room
          </button>
        </footer>
      </form>
    </aside>
  );
}

/** F3: pick the space's profile song. Saves at once and shows up on every member's screen. */
function SongSection({ spaceId }: { spaceId: Id<"spaces"> }) {
  const song = useQuery(api.spaces.song, { spaceId });
  const setSong = useMutation(api.spaces.setSong);
  const [link, setLink] = useState("");
  const [error, setError] = useState("");
  const save = (url: string, title?: string) => {
    setError("");
    void setSong({ spaceId, url, title }).catch(() => setError("that link did not work. use an https link to an audio file."));
  };
  return (
    <section className="space-editor-section">
      <h3>Profile song</h3>
      <div className="space-wallpaper-grid">
        {BUNDLED_TRACKS.map((track) => (
          <button key={track.url} type="button" className={song?.url === track.url ? "is-selected" : ""} aria-pressed={song?.url === track.url} onClick={() => save(track.url, track.title)}>
            <strong>♪ {track.title}</strong>
          </button>
        ))}
      </div>
      <label className="widget-editor-field">
        <span>Or a link to an audio file</span>
        <input type="url" inputMode="url" placeholder="https://" value={link} onChange={(event) => setLink(event.target.value)} />
      </label>
      <div className="space-kind-picker">
        <div>
          <button type="button" disabled={!isSongUrl(link.trim())} onClick={() => { save(link.trim()); setLink(""); }}>use this link</button>
          {song && <button type="button" onClick={() => save("")}>no song</button>}
        </div>
      </div>
      {error && <p className="space-editor-help" role="alert">{error}</p>}
      <p className="space-editor-help">Nothing plays on its own. Everyone presses play for themselves.</p>
    </section>
  );
}
/** F9: four skins, live for every member. */
function SkinSection({ spaceId }: { spaceId: Id<"spaces"> }) {
  const skin = useQuery(api.spaces.skin, { spaceId });
  const setSkin = useMutation(api.spaces.setSkin);
  const current = skin ?? "";
  return (
    <section className="space-editor-section">
      <h3>Skin</h3>
      <div className="space-wallpaper-grid">
        {SKINS.map((skin) => (
          <button key={skin.id} type="button" className={current === skin.id ? "is-selected" : ""} aria-pressed={current === skin.id} onClick={() => void setSkin({ spaceId, skin: current === skin.id ? "" : skin.id }).catch(() => {})}>
            <span className="space-wallpaper-preview" aria-hidden="true" style={{ background: skin.background, borderColor: skin.accent }}><i style={{ background: skin.accent }} /><i /><i /></span>
            <strong>{skin.name}</strong>
          </button>
        ))}
      </div>
      <p className="space-editor-help">Changes every member's screen at once. Tap the chosen one again for none.</p>
    </section>
  );
}