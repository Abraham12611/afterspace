import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { OPEN_LETTER, OPEN_RECEIPT, markLayerActive } from "../lib/afterEvents";
import type { MailArrivalEvent } from "../lib/mailArrival";
import { playSound } from "../lib/sounds";
import { LetterComposer } from "./LetterComposer";
import { MailArrival } from "./MailArrival";
import { ReceiptCapture } from "./ReceiptCapture";
import "../styles/letters.css";

/**
 * Mounted once in a live space. Opens the letter composer and the receipt
 * sheet when a card or the buddy list asks (src/lib/afterEvents.ts), lands a
 * new letter for you with the envelope arrival, and tells the sender
 * "theo read your letter".
 */
export function LettersLayer({ spaceId }: { spaceId: Id<"spaces"> }) {
  const letters = useQuery(api.letters.forSpace, { spaceId });
  const [composer, setComposer] = useState<{ userId?: string } | null>(null);
  const [receipt, setReceipt] = useState<{ widgetId?: Id<"widgets"> } | null>(null);
  const [toast, setToast] = useState("");
  const [arrivals, setArrivals] = useState<MailArrivalEvent[]>([]);

  useEffect(() => markLayerActive(), []);
  useEffect(() => {
    const onLetter = (event: Event) => setComposer({ userId: (event as CustomEvent<{ userId?: string }>).detail?.userId });
    const onReceipt = (event: Event) => setReceipt({ widgetId: (event as CustomEvent<{ widgetId?: Id<"widgets"> }>).detail?.widgetId });
    window.addEventListener(OPEN_LETTER, onLetter);
    window.addEventListener(OPEN_RECEIPT, onReceipt);
    return () => {
      window.removeEventListener(OPEN_LETTER, onLetter);
      window.removeEventListener(OPEN_RECEIPT, onReceipt);
    };
  }, []);

  // what I already knew when the page loaded does not "arrive" again
  const seen = useRef<Set<string> | null>(null);
  const reads = useRef<Map<string, number> | null>(null);
  useEffect(() => {
    if (!letters) return;
    const fresh: MailArrivalEvent[] = [];
    let readBy = "";
    if (seen.current === null || reads.current === null) {
      seen.current = new Set(letters.map((l) => l.id));
      reads.current = new Map(letters.filter((l) => l.mine).map((l) => [l.id, l.readBy.length]));
      return;
    }
    for (const l of letters) {
      if (!seen.current.has(l.id)) {
        seen.current.add(l.id);
        if (l.canOpen && !l.mine) {
          fresh.push({
            id: `letter-${l.id}`,
            from: l.fromName,
            subject: "a sealed letter",
            createdAt: Date.now(),
            label: "letter",
            because: l.openAt && !l.unlocked ? "a sealed letter for you, not yet" : "a sealed letter for you",
            widgetId: l.widgetId,
            hasDocument: false,
          });
        }
      }
      if (l.mine) {
        const before = reads.current.get(l.id) ?? 0;
        if (l.readBy.length > before) readBy = l.readBy[l.readBy.length - 1];
        reads.current.set(l.id, l.readBy.length);
      }
    }
    if (fresh.length) setArrivals((current) => [...fresh, ...current].slice(0, 6));
    if (readBy) {
      setToast(`${readBy.toLowerCase()} read your letter`);
      playSound("place");
    }
  }, [letters]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const scale = useMemo(() => (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? 0.3 : 1), []);

  return (
    <>
      {arrivals.length > 0 && <MailArrival events={arrivals} scale={scale} />}
      {composer && <LetterComposer spaceId={spaceId} initialUserId={composer.userId} onClose={() => setComposer(null)} />}
      {receipt && <ReceiptCapture spaceId={spaceId} widgetId={receipt.widgetId} onClose={() => setReceipt(null)} />}
      {toast && (
        <div className="after-toast" role="status">
          {toast}
        </div>
      )}
    </>
  );
}
