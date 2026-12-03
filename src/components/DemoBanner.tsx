import { useEffect, useRef, useState, type FormEvent } from "react";
import { SPACES_BY_ID } from "../data/spaces";
import { WELCOME_KEY, welcomeWanted } from "../lib/welcome";
import { isWelcomeOpen, setWelcomeOpen } from "./welcomeState";

/** The page asks the live room to open the space maker (LiveSpace listens). */
export const MAKE_SPACE_EVENT = "afterspace:make-space";

/**
 * The strip belongs to the tour: the rooms in the fixtures (`SPACES_BY_ID`)
 * and every page that isn't a room. A room nobody toured (a made room, our
 * house on the dev lane) is plain: no "this is the demo page", no "these rooms are the tour".
 */
function onTour(): boolean {
  const room = /^#\/space\/([^/?]+)/.exec(window.location.hash)?.[1];
  return !room || room in SPACES_BY_ID;
}

/** `?take=1`: a recording. No strip, no tour banner, on any room (takes only). */
function recording(): boolean {
  const hashQuery = window.location.hash.split("?")[1] ?? "";
  return [window.location.search, hashQuery].some((q) => new URLSearchParams(q).get("take") === "1");
}

/** The query param from `?x=` or from the hash's own query (`#/space/a?x=`). */
function param(name: string): string | null {
  const hashQuery = window.location.hash.split("?")[1] ?? "";
  return new URLSearchParams(window.location.search).get(name) ?? new URLSearchParams(hashQuery).get(name);
}

function readSeen(): string | null {
  try {
    return window.localStorage.getItem(WELCOME_KEY);
  } catch {
    return null;
  }
}

function markSeen() {
  try {
    window.localStorage.setItem(WELCOME_KEY, "seen");
  } catch {
    /* private mode: it shows again next visit, which is fine */
  }
}

let forceSpent = false;
function wantsWelcome(): boolean {
  const wanted = welcomeWanted({ notice: param("notice"), recording: recording(), tour: onTour(), stored: readSeen(), allowForce: !forceSpent });
  forceSpent = true;
  return wanted;
}

/* Decided before the first paint so the orb hint never gets a frame ahead of the welcome. */
if (typeof window !== "undefined") setWelcomeOpen(wantsWelcome());

/* a take marks the page so CSS can drop what the camera shouldn't see (the card bar on a phone tap, index.css) */
if (typeof document !== "undefined" && recording()) document.documentElement.dataset.take = "1";

function useOnTour(): boolean {
  const [tour, setTour] = useState(onTour);
  useEffect(() => {
    const read = () => setTour(onTour());
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  return tour;
}

/**
 * `onMakeSpace` is set where rooms are open (the dev lane today, see
 * `roomsOpen` in convex/spaces.ts): the waitlist becomes "make your own".
 * Without it the banner and notice offer the waitlist, as on prod. `pending`
 * (the lane question not answered yet) draws the strip with neither offer, so
 * the dev lane never paints "Join the waitlist" for a frame.
 */
export function DemoBanner({ onJoinWaitlist, onMakeSpace, pending = false }: { onJoinWaitlist?: (email: string) => Promise<null>; onMakeSpace?: () => void; pending?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [view, setView] = useState<"notice" | "waitlist">("notice");
  const [submitted, setSubmitted] = useState(false);
  const [email, setEmail] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const tour = useOnTour();

  async function joinWaitlist(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      if (onJoinWaitlist) await onJoinWaitlist(email.trim());
      setSubmitted(true);
    } catch {
      setError("couldn't save your email. try again?");
    } finally {
      setSaving(false);
    }
  }

  /* The welcome opens by itself on a first visit to a tour page (once per
     browser, see lib/welcome.ts). The decision was made at load (module top);
     a later arrival on a tour page (back from a made space) asks again. */
  useEffect(() => {
    const el = dialog.current;
    if (!tour) { setWelcomeOpen(false); return; }
    if (!el || el.open) return;
    if (isWelcomeOpen() || wantsWelcome()) {
      setView("notice");
      setWelcomeOpen(true);
      el.showModal();
    }
  }, [tour]);

  function openNotice() {
    setView("notice");
    setSubmitted(false);
    setWelcomeOpen(true);
    dialog.current?.showModal();
  }

  /* every way out (buttons, backdrop, Escape, make your own) lands here */
  function onClosed() {
    markSeen();
    setWelcomeOpen(false);
  }

  function makeSpace() {
    dialog.current?.close();
    onMakeSpace?.();
  }

  function openWaitlist() {
    setView("waitlist");
    setSubmitted(false);
    setError("");
    setWelcomeOpen(true);
    dialog.current?.showModal();
  }

  if (!tour || recording()) return null;

  return (
    <>
      <aside className="demo-banner" data-testid="demo-banner">
        <button className="demo-banner-label" onClick={openNotice} data-testid="demo-notice-open">
          <span className="demo-mini-spark" aria-hidden="true">✦</span> this is the demo page
        </button>
        {pending ? null : onMakeSpace ? (
          <>
            <p aria-hidden="true">·</p>
            <button className="demo-banner-cta" onClick={makeSpace} data-testid="demo-make-space">
              make your own <span aria-hidden="true">→</span>
            </button>
          </>
        ) : (
          <>
            <p aria-hidden="true">·</p>
            <button className="demo-banner-cta" onClick={openWaitlist} data-testid="demo-waitlist-open">
              join the waitlist <span aria-hidden="true">→</span>
            </button>
          </>
        )}
      </aside>

      <dialog className="demo-waitlist" ref={dialog} data-testid="demo-waitlist-dialog" aria-label="welcome to afterspace"
        onClose={onClosed}
        onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
        <div className="demo-waitlist-layout">
          <div className="demo-poster" aria-hidden="true">
            <div className="demo-poster-brand"><img src="/brand/wordmark-96.png" alt="afterspace" /></div>
            <div className="demo-poster-collage">
              <div className="demo-poster-paper" />
              <figure className="demo-poster-photo">
                <img src="/mascots/wisp-thriving.png" alt="" />
                <figcaption>wisp, the page pet <span>♡</span></figcaption>
              </figure>
              <img className="demo-poster-sticker" src="/mascots/pip.png" alt="" />
            </div>
            <div className="demo-poster-caption"><strong>your friends' page,<br />back from the dead.</strong><span>a live page for your group.</span></div>
          </div>

          <div className="demo-waitlist-content">
            <div className="demo-waitlist-topline">
              {view === "waitlist" && !submitted ? (
                <button className="demo-waitlist-back" onClick={() => setView("notice")} data-testid="demo-waitlist-back">← the demo</button>
              ) : <span className="demo-eyebrow"><i /> {view === "notice" ? "a work in progress" : onJoinWaitlist ? "you're on the list" : "waitlist preview"}</span>}
              <button className="demo-waitlist-close" onClick={() => dialog.current?.close()} data-testid="demo-waitlist-close" aria-label="close">×</button>
            </div>

            {view === "notice" ? (
              <div className="demo-waitlist-body" data-testid="demo-welcome-notice">
                <h2>you're in<br /><em>the demo.</em></h2>
                <p>built for kiroween. open for a look around.</p>
                <p className="demo-notice-detail">these spaces are made up. poke anything, it resets.</p>
                <button className="demo-waitlist-submit" onClick={() => dialog.current?.close()} data-testid="demo-notice-explore">explore the demo <span>→</span></button>
                <div className="demo-notice-waitlist">
                  <span>want one for your own group?</span>
                  {onMakeSpace ? (
                    <button onClick={makeSpace} data-testid="demo-notice-make">make your own <span>↗</span></button>
                  ) : (
                    <button onClick={openWaitlist} data-testid="demo-notice-waitlist">join the waitlist <span>↗</span></button>
                  )}
                </div>
              </div>
            ) : submitted ? (
              <div className="demo-waitlist-body demo-waitlist-confirmation" key="confirmation">
                <h2>{onJoinWaitlist ? "you're on" : "that's"}<br /><em>{onJoinWaitlist ? "the list." : "the idea."}</em></h2>
                <p>{onJoinWaitlist ? "thanks for being here early." : "a little preview of what's next."}</p>
                <p className="demo-notice-detail">{onJoinWaitlist ? "your email is saved. we'll tell you when afterspace is ready for your group." : "the waitlist is still a mock-up. your email hasn't been saved."}</p>
                <button className="demo-waitlist-submit" onClick={() => dialog.current?.close()} data-testid="demo-waitlist-done">back to exploring <span>→</span></button>
              </div>
            ) : (
              <div className="demo-waitlist-body" key="waitlist">
                <h2>your people.<br /><em>your space.</em></h2>
                <p>we're making room for your group. join the waitlist to hear when it's ready.</p>
                <form onSubmit={joinWaitlist}>
                  <label htmlFor="demo-waitlist-email">your email</label>
                  <input id="demo-waitlist-email" type="email" placeholder="you@example.com" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={254} autoComplete="email" required disabled={saving} data-testid="demo-waitlist-email" />
                  {error && <p className="demo-waitlist-error" data-testid="demo-waitlist-error">{error}</p>}
                  <button className="demo-waitlist-submit" type="submit" disabled={saving} data-testid="demo-waitlist-submit">{saving ? "saving your spot…" : "keep me in the loop"} <span>{saving ? "…" : "→"}</span></button>
                </form>
                <small className="demo-waitlist-preview">{onJoinWaitlist ? "just your email, so we can tell you when it's ready." : "just a preview. emails aren't collected yet."}</small>
              </div>
            )}
            <div className="demo-waitlist-footnote"><span>made for the group chat.</span><span>and everything after.</span></div>
          </div>
        </div>
      </dialog>
    </>
  );
}