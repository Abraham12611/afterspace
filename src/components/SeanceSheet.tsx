import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { useAction, useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { awayLabel, needsSeance, previousVisitAt, type SeanceLine } from "../lib/seance";
import "../styles/seance.css";

/** Anything can open the sheet (the dock item does): `window.dispatchEvent(new Event(SEANCE_EVENT))`. */
export const SEANCE_EVENT = "afterspace:seance";

type Phase = "ask" | "reading" | "done" | "failed";

/**
 * F8 seance: a candle sheet that offers "summon what you missed" when you come back after 24 h+,
 * and opens from the dock any time. Up to 6 lines, each tied to a card; tapping a line closes the
 * sheet and flies the board to that card (`onJump`).
 */
export function SeanceSheet({ spaceId, onJump }: { spaceId: Id<"spaces">; onJump: (widgetId: string) => void }) {
  const status = useQuery(api.seance.status, { spaceId });
  const summon = useAction(api.seance.summon);
  const dismiss = useMutation(api.seance.dismiss);
  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState<Phase>("ask");
  const [lines, setLines] = useState<SeanceLine[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [awayFor, setAwayFor] = useState<string | null>(null);
  const offered = useRef(false);
  const root = useRef<HTMLDivElement>(null);

  // the auto offer: once per page load, only when the server says this return has not been seen
  useEffect(() => {
    if (!status || offered.current) return;
    const now = Date.now();
    const previous = previousVisitAt(status.visits, now);
    if (needsSeance({ previous, newest: status.visits[0] ?? null, seenAt: status.seenAt ?? undefined, now })) {
      offered.current = true;
      setAwayFor(previous === null ? null : awayLabel(now - previous));
      setPhase("ask");
      setOpen(true);
    }
  }, [status]);

  useEffect(() => {
    const onOpen = () => {
      const now = Date.now();
      const previous = status ? previousVisitAt(status.visits, now) : null;
      setAwayFor(previous !== null && now - previous >= 24 * 3_600_000 ? awayLabel(now - previous) : null);
      setPhase("ask");
      setLines([]);
      setNote(null);
      setOpen(true);
    };
    window.addEventListener(SEANCE_EVENT, onOpen);
    return () => window.removeEventListener(SEANCE_EVENT, onOpen);
  }, [status]);

  const close = useCallback(() => {
    setOpen(false);
    void dismiss({ spaceId }).catch(() => {});
  }, [dismiss, spaceId]);

  useEffect(() => {
    if (!open) return;
    root.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, close]);

  const run = () => {
    setPhase("reading");
    void summon({ spaceId })
      .then((r) => {
        setLines(r.lines);
        setNote(r.note);
        setPhase("done");
        void dismiss({ spaceId }).catch(() => {});
      })
      .catch(() => setPhase("failed"));
  };

  if (!open) return null;
  return (
    <div className="seance" role="dialog" aria-label="summon what you missed" ref={root} tabIndex={-1} data-testid="seance">
      <div className={`seance-candle${phase === "reading" ? " is-reading" : ""}`} aria-hidden="true">
        <i className="seance-flame" />
        <i className="seance-wax" />
      </div>
      <div className="seance-body">
        <button type="button" className="seance-close" onClick={close} aria-label="close">
          ×
        </button>
        {phase === "ask" ? (
          <>
            <h2 className="seance-title">{awayFor ? `you were gone ${awayFor}` : "light the candle"}</h2>
            <p className="seance-sub">summon what you missed?</p>
            <button type="button" className="seance-go" onClick={run}>
              summon
            </button>
          </>
        ) : null}
        {phase === "reading" ? <p className="seance-sub">the candle is listening…</p> : null}
        {phase === "failed" ? (
          <>
            <p className="seance-sub">the candle went out. try once more?</p>
            <button type="button" className="seance-go" onClick={run}>
              summon again
            </button>
          </>
        ) : null}
        {phase === "done" ? (
          <>
            <h2 className="seance-title">while you were away</h2>
            {lines.length === 0 ? <p className="seance-sub">nothing moved. the board looks like you left it.</p> : null}
            <ol className="seance-lines">
              {lines.map((line, i) => (
                <li key={`${line.widgetId}-${i}`} style={{ "--i": i } as CSSProperties}>
                  <button
                    type="button"
                    onClick={() => {
                      onJump(line.widgetId);
                      close();
                    }}
                  >
                    {line.text}
                  </button>
                </li>
              ))}
            </ol>
            {note ? <p className="seance-note">{note}</p> : null}
          </>
        ) : null}
      </div>
    </div>
  );
}
