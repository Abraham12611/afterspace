import { useEffect, useMemo, useRef, useState } from "react";
import { useAction, useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { formatCents, parseAmountToCents, splitEvenly, splitLine, MERCHANT_MAX } from "../lib/receipt";
import { checkImage, UPLOAD_WHY } from "../lib/upload";
import { useImageUpload } from "../live/useImageUpload";
import { playSound } from "../lib/sounds";
import { MemberFace } from "./MemberFace";
import "../styles/letters.css";
import "../styles/receipts.css";

/**
 * F7: snap or upload a receipt, see what was read, pick who's in, confirm.
 * The model only fills the three boxes (merchant, total, currency); the
 * payer can change them, and nothing is written until they press the button
 * (convex/receipts.ts confirm). With no key, a limit, or an unreadable photo
 * the same boxes are simply empty and the payer types them in.
 */

type Step = "pick" | "reading" | "review";

const WHY: Record<string, string> = {
  "no-key": "the receipt reader is asleep. type it in",
  spent: "the receipt reader is resting until tomorrow. type it in",
  unreadable: "couldn't read that one. type it in, or try another photo",
  missing: "the photo went missing. type it in, or try again",
  "not-yours": "couldn't read that one. type it in",
};

export function ReceiptCapture({ spaceId, widgetId, onClose }: { spaceId: Id<"spaces">; widgetId?: Id<"widgets">; onClose: () => void }) {
  const people = useQuery(api.receipts.people, { spaceId });
  const upload = useImageUpload();
  const begin = useMutation(api.receipts.begin);
  const readAction = useAction(api.receipts.read);
  const confirm = useMutation(api.receipts.confirm);

  const [step, setStep] = useState<Step>("pick");
  const [receiptId, setReceiptId] = useState<Id<"receipts"> | undefined>();
  const [merchant, setMerchant] = useState("");
  const [total, setTotal] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [date, setDate] = useState<string | undefined>();
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [inSet, setInSet] = useState<Set<string> | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  // default: everyone who isn't away (the payer always counts as in unless they untick themselves)
  const chosen = useMemo(() => inSet ?? new Set((people ?? []).filter((p) => !p.away || p.isMe).map((p) => String(p.id))), [inSet, people]);
  const cents = parseAmountToCents(total);
  const cur = currency.trim().toUpperCase();
  const curOk = /^[A-Z]{3}$/.test(cur);
  const shares = cents !== null ? splitEvenly(cents, chosen.size) : [];
  const ready = cents !== null && curOk && merchant.trim().length > 0 && chosen.size > 0 && !busy;

  const handle = async (file: File | Blob) => {
    setError("");
    const check = checkImage(file);
    if (!check.ok) {
      setError(UPLOAD_WHY[check.why]);
      return;
    }
    setStep("reading");
    try {
      const storageId = await upload(file);
      const id = await begin({ spaceId, storageId });
      setReceiptId(id);
      const out = await readAction({ receiptId: id });
      if (out.read) {
        setMerchant(out.read.merchant.toLowerCase());
        setTotal((out.read.totalCents / 100).toFixed(2));
        setCurrency(out.read.currency);
        setDate(out.read.date);
        setNote("here's what i read. check it before you add it");
      } else {
        setNote(WHY[out.why ?? "unreadable"] ?? WHY.unreadable);
      }
    } catch (e) {
      const data = (e as { data?: unknown }).data;
      setNote(typeof data === "string" ? `${data}. type it in` : e instanceof Error && !e.message.includes("Server Error") ? `${e.message}. type it in` : WHY.unreadable);
    }
    setStep("review");
  };

  const trySample = async () => {
    try {
      const res = await fetch("/demo/receipt-sample.jpg");
      if (!res.ok) throw new Error("no sample");
      await handle(await res.blob());
    } catch {
      setError("couldn't load the sample");
    }
  };

  const toggle = (id: string) =>
    setInSet((current) => {
      const next = new Set(current ?? chosen);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const submit = async () => {
    if (!ready || cents === null) return;
    setBusy(true);
    setError("");
    try {
      await confirm({
        spaceId,
        ...(receiptId ? { receiptId } : {}),
        ...(widgetId ? { widgetId } : {}),
        read: { merchant: merchant.trim().slice(0, MERCHANT_MAX), totalCents: cents, currency: cur, ...(date ? { date } : {}) },
        inIds: [...chosen] as Id<"members">[],
      });
      playSound("place");
      onClose();
    } catch (e) {
      const data = (e as { data?: unknown }).data;
      setError(typeof data === "string" ? data : "couldn't add that, try again");
      setBusy(false);
    }
  };

  const preview = ready && cents !== null ? splitLine({ merchant: merchant.trim(), totalCents: cents, currency: cur }, shares) : "";

  return (
    <div className="after-sheet-scrim" onPointerDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="after-sheet receipt-capture" role="dialog" aria-modal="true" aria-labelledby="receipt-title">
        <header className="after-sheet-head">
          <h2 id="receipt-title" className="font-pixel">scan a receipt</h2>
          <button ref={closeRef} type="button" className="after-sheet-x" aria-label="close" onClick={onClose}>
            <span aria-hidden="true">×</span>
          </button>
        </header>

        {step === "pick" && (
          <>
            <p className="after-hint">a photo of the receipt. you check it before anything is added.</p>
            <div className="receipt-pick">
              <label className="after-primary receipt-file">
                take a photo
                <input type="file" accept="image/*" capture="environment" onChange={(event) => { const f = event.target.files?.[0]; event.target.value = ""; if (f) void handle(f); }} />
              </label>
              <label className="after-secondary receipt-file">
                upload one
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => { const f = event.target.files?.[0]; event.target.value = ""; if (f) void handle(f); }} />
              </label>
            </div>
            <div className="receipt-alt">
              <button type="button" className="after-link" onClick={() => void trySample()}>try the sample receipt</button>
              <button type="button" className="after-link" onClick={() => { setNote("type in what was on it"); setStep("review"); }}>type it in instead</button>
            </div>
            {error && <p className="after-error" role="alert">{error}</p>}
          </>
        )}

        {step === "reading" && (
          <p className="receipt-reading" role="status">
            <span className="receipt-spin" aria-hidden="true" />
            reading your receipt…
          </p>
        )}

        {step === "review" && (
          <>
            {note && <p className="after-hint" role="status">{note}</p>}
            <label className="after-field">
              <span className="after-label">where</span>
              <input type="text" value={merchant} maxLength={MERCHANT_MAX} onChange={(event) => setMerchant(event.target.value)} placeholder="pizza palace" />
            </label>
            <div className="receipt-row">
              <label className="after-field">
                <span className="after-label">total</span>
                <input type="text" inputMode="decimal" value={total} onChange={(event) => setTotal(event.target.value)} placeholder="84.00" aria-invalid={total !== "" && cents === null} />
              </label>
              <label className="after-field receipt-cur">
                <span className="after-label">currency</span>
                <input type="text" value={currency} maxLength={3} onChange={(event) => setCurrency(event.target.value.toUpperCase())} aria-invalid={!curOk} />
              </label>
            </div>
            <fieldset className="after-field">
              <legend>who's in</legend>
              <div className="after-chips">
                {(people ?? []).map((p) => (
                  <button key={p.id} type="button" className="after-chip" aria-pressed={chosen.has(String(p.id))} onClick={() => toggle(String(p.id))}>
                    <MemberFace name={p.name} emoji={p.emoji} color={p.color} size="xs" />
                    {p.isMe ? "you" : p.name.toLowerCase()}
                    {p.away ? " (away)" : ""}
                  </button>
                ))}
              </div>
            </fieldset>
            {preview ? (
              <p className="receipt-preview" aria-live="polite">{preview}</p>
            ) : (
              <p className="after-hint">{cents !== null ? "" : "type the total, like 84.00"}{cents !== null && !curOk ? "use a 3 letter currency, like USD" : ""}</p>
            )}
            {cents !== null && chosen.size > 0 && <p className="after-hint">you paid {formatCents(cents, curOk ? cur : "USD")}. the others owe you their share.</p>}
            {error && <p className="after-error" role="alert">{error}</p>}
            <footer className="after-sheet-foot">
              <button type="button" className="after-secondary" onClick={onClose}>cancel</button>
              <button type="button" className="after-primary" disabled={!ready} onClick={() => void submit()}>
                {busy ? "adding…" : "add to the split"}
              </button>
            </footer>
          </>
        )}
      </div>
    </div>
  );
}
