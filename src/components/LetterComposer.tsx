import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { LETTER_MAX, checkLetterText, describeOpens, openAtOfDate, quickOpenAt, type QuickPick } from "../lib/letters";
import { useImageUpload } from "../live/useImageUpload";
import { playSound } from "../lib/sounds";
import { MemberFace } from "./MemberFace";
import "../styles/letters.css";

/**
 * F6: the letter composer, a bottom sheet on phones and a card on wide
 * screens. Who it's for (everyone, or any of the members), up to 2,000
 * characters, an optional photo, and an optional "open on" time. The server
 * checks every rule again (convex/letters.ts); this screen only helps.
 */

type When = "now" | QuickPick | "date";
const WHEN: { id: When; label: string }[] = [
  { id: "now", label: "right away" },
  { id: "minute", label: "in 1 minute (demo)" },
  { id: "tomorrow", label: "tomorrow" },
  { id: "week", label: "in a week" },
  { id: "date", label: "pick a date" },
];

export function LetterComposer({
  spaceId,
  initialUserId,
  onClose,
}: {
  spaceId: Id<"spaces">;
  /** pre-pick this member (a buddy list row) */
  initialUserId?: string;
  onClose: () => void;
}) {
  const people = useQuery(api.letters.recipients, { spaceId });
  const send = useMutation(api.letters.send);
  const upload = useImageUpload();

  const [everyone, setEveryone] = useState(!initialUserId);
  const [picked, setPicked] = useState<Set<string>>(() => new Set(initialUserId ? [initialUserId] : []));
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [when, setWhen] = useState<When>("now");
  const [date, setDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const textRef = useRef<HTMLTextAreaElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    textRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    if (!photo) return setPreview(null);
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  const checked = checkLetterText(text);
  const openAt = useMemo(() => {
    const now = Date.now();
    if (when === "now") return undefined;
    if (when === "date") return openAtOfDate(date, now) ?? null;
    return quickOpenAt(when, now);
  }, [when, date]);
  const whenLine = openAt === undefined ? "" : openAt === null ? "pick a day from tomorrow on" : describeOpens(openAt, Date.now());
  const toCount = everyone ? 1 : picked.size;
  const canSend = checked.ok && toCount > 0 && openAt !== null && !busy;
  const left = LETTER_MAX - text.length;

  const toggle = (userId: string) => {
    setEveryone(false);
    setPicked((current) => {
      const next = new Set(current);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return next;
    });
  };

  const submit = async () => {
    if (!canSend || !checked.ok) return;
    setBusy(true);
    setError("");
    try {
      const photoId = photo ? await upload(photo) : undefined;
      const ids = (people ?? []).filter((p) => picked.has(p.userId)).map((p) => p.id);
      await send({
        spaceId,
        to: everyone ? "all" : ids,
        text: checked.text,
        ...(photoId ? { photoId } : {}),
        ...(openAt ? { openAt } : {}),
      });
      playSound("place");
      onClose();
    } catch (e) {
      const data = (e as { data?: unknown }).data;
      setError(typeof data === "string" ? data : e instanceof Error && !e.message.includes("Server Error") ? e.message : "couldn't send that, try again");
      setBusy(false);
    }
  };

  return (
    <div className="after-sheet-scrim" onPointerDown={(event) => event.target === event.currentTarget && onClose()}>
      <div ref={dialogRef} className="after-sheet letter-composer" role="dialog" aria-modal="true" aria-labelledby="letter-composer-title">
        <header className="after-sheet-head">
          <h2 id="letter-composer-title" className="font-pixel">write a letter</h2>
          <button type="button" className="after-sheet-x" aria-label="close" onClick={onClose}>
            <span aria-hidden="true">×</span>
          </button>
        </header>

        <fieldset className="after-field">
          <legend>to</legend>
          <div className="after-chips">
            <button type="button" className="after-chip" aria-pressed={everyone} onClick={() => setEveryone((value) => !value)}>
              everyone
            </button>
            {(people ?? []).map((p) => (
              <button key={p.id} type="button" className="after-chip" aria-pressed={!everyone && picked.has(p.userId)} onClick={() => toggle(p.userId)}>
                <MemberFace name={p.name} emoji={p.emoji} color={p.color} size="xs" />
                {p.name.toLowerCase()}
              </button>
            ))}
            {people && people.length === 0 && <span className="after-hint">nobody else is here yet</span>}
          </div>
        </fieldset>

        <label className="after-field">
          <span className="after-label">your letter</span>
          <textarea
            ref={textRef}
            value={text}
            maxLength={LETTER_MAX + 200}
            rows={6}
            placeholder="dear friend…"
            onChange={(event) => setText(event.target.value)}
          />
          <span className={`after-hint ${left < 0 ? "is-bad" : ""}`}>{left < 0 ? `${-left} too many` : `${left} left`}</span>
        </label>

        <div className="after-field">
          <span className="after-label">a photo (optional)</span>
          {preview ? (
            <div className="letter-photo">
              <img src={preview} alt="your photo" />
              <button type="button" className="after-link" onClick={() => setPhoto(null)}>
                remove
              </button>
            </div>
          ) : (
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              aria-label="add a photo"
              onChange={(event) => {
                const file = event.target.files?.[0] ?? null;
                event.target.value = "";
                if (!file) return;
                if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 5 * 1024 * 1024) {
                  setError("photos must be a jpg, png or webp under 5 mb");
                  return;
                }
                setError("");
                setPhoto(file);
              }}
            />
          )}
        </div>

        <fieldset className="after-field">
          <legend>opens</legend>
          <div className="after-chips" role="radiogroup" aria-label="when it opens">
            {WHEN.map((option) => (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={when === option.id}
                className="after-chip"
                aria-pressed={when === option.id}
                onClick={() => setWhen(option.id)}
              >
                {option.label}
              </button>
            ))}
          </div>
          {when === "date" && (
            <input type="date" className="after-date" aria-label="open on" value={date} onChange={(event) => setDate(event.target.value)} />
          )}
          {whenLine && <span className="after-hint">{whenLine}</span>}
        </fieldset>

        {error && (
          <p className="after-error" role="alert">
            {error}
          </p>
        )}

        <footer className="after-sheet-foot">
          <button type="button" className="after-secondary" onClick={onClose}>
            cancel
          </button>
          <button type="button" className="after-primary" disabled={!canSend} onClick={() => void submit()}>
            {busy ? "sealing…" : "seal it"}
          </button>
        </footer>
      </div>
    </div>
  );
}
