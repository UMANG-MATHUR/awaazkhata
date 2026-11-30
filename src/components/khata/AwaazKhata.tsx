import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { formatDistanceToNowStrict, format } from "date-fns";
import {
  Mic, MicOff, Volume2, VolumeX, Send, MessageCircle, ChevronDown, Pencil, Undo2, X, Copy, Share2,
  RotateCcw, AlertTriangle, Sparkles, Check, UserPlus,
} from "lucide-react";
import { LANGS, getLang, type LangCode } from "@/lib/i18n";
import { parseVoiceEntry, type ParsedEntry } from "@/lib/parseVoiceEntry";
import {
  STORAGE_KEY, balanceOf, inr, loadLedger, seedData, todaysJama, totalUdhaar, uid,
  type Customer, type LedgerData,
} from "@/lib/ledger";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import { useSpeechSynthesis } from "@/hooks/useSpeechSynthesis";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface ActiveEntry { parsed: ParsedEntry; txnId: string | null; createdCustomerId: string | null; problem: string | null }
interface UndoState { txnId: string; createdCustomerId: string | null; key: number }

const initials = (n: string) => n.split(/\s+/).map((w) => w[0] ?? "").join("").slice(0, 2).toUpperCase();

export function AwaazKhata() {
  const [data, setData] = useState<LedgerData | null>(null);
  const [langCode, setLangCode] = useState<LangCode>("hi");
  const lang = getLang(langCode);
  const [entry, setEntry] = useState<ActiveEntry | null>(null);
  const [editing, setEditing] = useState(false);
  const [undo, setUndo] = useState<UndoState | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [receiptFor, setReceiptFor] = useState<string | null>(null);
  const [text, setText] = useState("");
  const tts = useSpeechSynthesis();
  const dataRef = useRef<LedgerData | null>(null);
  dataRef.current = data;

  useEffect(() => {
    setData(loadLedger());
    try {
      const l = localStorage.getItem("awaazkhata_lang") as LangCode | null;
      if (l && LANGS.some((x) => x.code === l)) setLangCode(l);
    } catch { /* ignore */ }
  }, []);
  useEffect(() => {
    if (data) try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch { /* quota */ }
  }, [data]);
  useEffect(() => {
    if (!undo) return;
    const t = setTimeout(() => setUndo(null), 6000);
    return () => clearTimeout(t);
  }, [undo]);

  const resolveCustomer = (d: LedgerData, name: string, id: string | null): { d: LedgerData; id: string; created: string | null } => {
    if (id && d.customers.some((c) => c.id === id)) return { d, id, created: null };
    const found = d.customers.find((c) => c.name.toLowerCase() === name.trim().toLowerCase());
    if (found) return { d, id: found.id, created: null };
    const c: Customer = { id: uid(), name: name.trim(), createdAt: Date.now() };
    return { d: { ...d, customers: [...d.customers, c] }, id: c.id, created: c.id };
  };

  const commit = useCallback((parsed: ParsedEntry) => {
    const d0 = dataRef.current;
    if (!d0) return;
    const problem = !parsed.customerName ? "Customer not recognised — tap Edit to add a name"
      : !parsed.amount ? "Amount not heard — tap Edit to enter ₹ amount" : null;
    if (problem) { setEntry({ parsed, txnId: null, createdCustomerId: null, problem }); setEditing(true); return; }
    const { d, id, created } = resolveCustomer(d0, parsed.customerName!, parsed.customerId);
    const txnId = uid();
    const next: LedgerData = { ...d, txns: [...d.txns, { id: txnId, customerId: id, type: parsed.type, amount: parsed.amount!, items: parsed.items, note: parsed.raw, at: Date.now() }] };
    setData(next);
    const name = next.customers.find((c) => c.id === id)?.name ?? parsed.customerName!;
    setEntry({ parsed: { ...parsed, customerId: id, customerName: name }, txnId, createdCustomerId: created, problem: null });
    setEditing(false);
    setUndo({ txnId, createdCustomerId: created, key: Date.now() });
    const amt = String(parsed.amount);
    tts.speak(parsed.type === "CREDIT" ? lang.confirmCredit(name, amt) : lang.confirmPaid(name, amt), lang.speech);
  }, [lang, tts]);

  const handleCommand = useCallback((raw: string) => {
    const d = dataRef.current;
    if (!raw.trim() || !d) return;
    commit(parseVoiceEntry(raw, d.customers));
  }, [commit]);

  const mic = useSpeechRecognition(lang.speech, handleCommand);

  const doUndo = () => {
    if (!undo || !data) return;
    const txns = data.txns.filter((t) => t.id !== undo.txnId);
    const customers = undo.createdCustomerId && !txns.some((t) => t.customerId === undo.createdCustomerId)
      ? data.customers.filter((c) => c.id !== undo.createdCustomerId) : data.customers;
    setData({ ...data, txns, customers });
    setUndo(null);
    setEntry(null);
    setEditing(false);
  };

  const saveEdit = (name: string, amount: number, type: ParsedEntry["type"]) => {
    if (!data || !entry) return;
    if (!name.trim() || !Number.isFinite(amount) || amount <= 0) return;
    if (!entry.txnId) {
      const match = data.customers.find((c) => c.name.toLowerCase() === name.trim().toLowerCase());
      commit({ ...entry.parsed, customerName: name.trim(), customerId: match?.id ?? null, isNew: !match, amount, type });
      return;
    }
    const { d, id, created } = resolveCustomer(data, name, null);
    const txns = d.txns.map((t) => (t.id === entry.txnId ? { ...t, customerId: id, amount, type } : t));
    // drop a customer that this entry created if it is now empty
    const orphan = entry.createdCustomerId && entry.createdCustomerId !== id && !txns.some((t) => t.customerId === entry.createdCustomerId);
    setData({ ...d, txns, customers: orphan ? d.customers.filter((c) => c.id !== entry.createdCustomerId) : d.customers });
    const newName = d.customers.find((c) => c.id === id)?.name ?? name;
    const createdNow = created ?? (orphan ? null : entry.createdCustomerId);
    setEntry({ ...entry, parsed: { ...entry.parsed, customerId: id, customerName: newName, amount, type }, createdCustomerId: createdNow });
    if (undo) setUndo({ ...undo, createdCustomerId: createdNow });
    setEditing(false);
  };

  const resetDemo = () => {
    if (!window.confirm("Reset all customers and entries to the demo data?")) return;
    setData(seedData());
    setEntry(null);
    setUndo(null);
  };

  const sorted = useMemo(() => {
    if (!data) return [];
    const last = (id: string) => Math.max(0, ...data.txns.filter((t) => t.customerId === id).map((t) => t.at));
    return [...data.customers].sort((a, b) => last(b.id) - last(a.id));
  }, [data]);

  const switchLang = (c: LangCode) => {
    mic.cancel();
    setLangCode(c);
    try { localStorage.setItem("awaazkhata_lang", c); } catch { /* ignore */ }
  };

  if (!data) {
    return <div className="flex min-h-screen items-center justify-center bg-background text-muted-foreground">Opening your khata…</div>;
  }

  const micBlocked = !mic.supported || mic.error === "blocked" || mic.error === "unsupported";
  const receiptCustomer = receiptFor ? data.customers.find((c) => c.id === receiptFor) ?? null : null;

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-border/70 bg-background/85 backdrop-blur-md">
        <div className="mx-auto max-w-md px-4 pt-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <LogoMark />
              <div className="min-w-0">
                <h1 className="truncate text-lg font-extrabold tracking-tight text-primary">AwaazKhata</h1>
                <p className="truncate text-xs font-medium text-muted-foreground">Voice-First Udhaar &amp; Billing Ledger</p>
              </div>
            </div>
            <button
              type="button"
              onClick={tts.toggle}
              disabled={!tts.available}
              aria-label={tts.enabled ? "Mute audio readback" : "Unmute audio readback"}
              aria-pressed={!tts.enabled}
              className="grid size-11 shrink-0 place-items-center rounded-full border border-border bg-card text-primary shadow-card transition active:scale-95 disabled:opacity-40"
            >
              {tts.enabled && tts.available ? <Volume2 className="size-5" /> : <VolumeX className="size-5" />}
            </button>
          </div>
          <nav aria-label="Language" className="no-scrollbar -mx-4 mt-3 flex justify-start gap-2 overflow-x-auto px-4 pb-3">
            {LANGS.map((l) => (
              <button
                key={l.code}
                type="button"
                onClick={() => switchLang(l.code)}
                aria-pressed={l.code === langCode}
                className={cn(
                  "shrink-0 rounded-full border px-4 py-2 text-[15px] font-semibold transition active:scale-95",
                  l.code === langCode ? "border-primary bg-primary text-primary-foreground shadow-card" : "border-border bg-card text-foreground",
                )}
              >
                {l.native}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-md space-y-5 px-4 pt-5 pb-64">
        {/* Summary */}
        <section className="grid grid-cols-2 gap-3">
          <div className="rounded-[20px] bg-gradient-udhaar p-4 shadow-card">
            <p className="text-xs font-bold uppercase tracking-wide text-udhaar-foreground">Total {lang.credit}</p>
            <p className="mt-1 text-[28px] font-extrabold leading-tight tabular-nums text-udhaar-foreground">{inr(totalUdhaar(data))}</p>
            <p className="mt-1 text-sm text-udhaar-foreground/80">Credit pending</p>
          </div>
          <div className="rounded-[20px] bg-gradient-jama p-4 shadow-card">
            <p className="text-xs font-bold uppercase tracking-wide text-jama-foreground">Today's {lang.paid}</p>
            <p className="mt-1 text-[28px] font-extrabold leading-tight tabular-nums text-jama-foreground">{inr(todaysJama(data))}</p>
            <p className="mt-1 text-sm text-jama-foreground/80">Received today</p>
          </div>
        </section>

        {/* Customers */}
        <section>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-lg font-bold">Customer Khata</h2>
            <span className="text-sm text-muted-foreground">{data.customers.length} customers</span>
          </div>
          <ul className="space-y-3">
            {sorted.map((c) => {
              const bal = balanceOf(data, c.id);
              const txns = data.txns.filter((t) => t.customerId === c.id).sort((a, b) => b.at - a.at);
              const last = txns[0];
              const open = expanded === c.id;
              return (
                <li key={c.id} className="overflow-hidden rounded-[20px] bg-card shadow-card">
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4">
                    <button type="button" onClick={() => setExpanded(open ? null : c.id)} aria-expanded={open} className="flex min-w-0 items-center gap-3 text-left">
                      <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-secondary text-base font-bold text-primary">{initials(c.name)}</span>
                      <span className="min-w-0">
                        <span className="flex items-center gap-1 truncate text-base font-bold">
                          {c.name}
                          <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
                        </span>
                        <span className="block truncate text-sm text-muted-foreground">
                          {last ? `${formatDistanceToNowStrict(last.at, { addSuffix: true })} · ${last.type === "CREDIT" ? lang.credit : lang.paid}` : "No entries yet"}
                        </span>
                      </span>
                    </button>
                    <div className="flex shrink-0 flex-col items-end gap-2">
                      <span className={cn("rounded-full px-3 py-1 text-base font-extrabold tabular-nums",
                        bal > 0 ? "bg-udhaar-soft text-udhaar-foreground" : "bg-jama-soft text-jama-foreground")}>
                        {inr(Math.abs(bal))}
                      </span>
                      <button type="button" onClick={() => setReceiptFor(c.id)}
                        className="inline-flex items-center gap-1 rounded-full bg-jama px-3 py-1.5 text-sm font-semibold text-primary-foreground active:scale-95">
                        <MessageCircle className="size-4" /> WhatsApp
                      </button>
                    </div>
                  </div>
                  <div className={cn("grid transition-[grid-template-rows] duration-300 ease-out", open ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
                    <div className="overflow-hidden">
                      <ol className="space-y-2 border-t border-border bg-muted/50 px-4 py-3">
                        {txns.map((t) => (
                          <li key={t.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 rounded-2xl bg-card p-3">
                            <div className="min-w-0">
                              <p className="text-sm font-semibold">
                                <span className={t.type === "CREDIT" ? "text-udhaar-foreground" : "text-jama-foreground"}>
                                  {t.type === "CREDIT" ? lang.credit : lang.paid}
                                </span>
                                <span className="text-muted-foreground"> · {format(t.at, "d MMM, h:mm a")}</span>
                              </p>
                              {t.items.length > 0 && <p className="mt-0.5 text-sm text-foreground/80">{t.items.join(", ")}</p>}
                            </div>
                            <span className={cn("text-base font-bold tabular-nums", t.type === "CREDIT" ? "text-udhaar-foreground" : "text-jama-foreground")}>
                              {t.type === "CREDIT" ? "+" : "−"}{inr(t.amount)}
                            </span>
                          </li>
                        ))}
                        {txns.length === 0 && <li className="text-sm text-muted-foreground">No entries yet.</li>}
                      </ol>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <footer className="pb-4 pt-2 text-center">
          <button type="button" onClick={resetDemo} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground underline-offset-4 hover:underline">
            <RotateCcw className="size-3.5" /> Reset Demo Data
          </button>
        </footer>
      </main>

      {/* Voice dock */}
      <div className="fixed inset-x-0 bottom-0 z-40">
        <div className="mx-auto max-w-md space-y-2 px-3">
          {undo && (
            <div key={undo.key} role="status" className="relative overflow-hidden rounded-2xl bg-primary text-primary-foreground shadow-card">
              <div className="flex items-center justify-between gap-3 px-4 py-3">
                <span className="flex items-center gap-2 text-[15px] font-medium"><Check className="size-4" /> Entry saved</span>
                <button type="button" onClick={doUndo} className="inline-flex items-center gap-1 rounded-full bg-primary-foreground/15 px-3 py-1.5 text-sm font-bold">
                  <Undo2 className="size-4" /> Undo Last Entry
                </button>
              </div>
              <div className="h-1 bg-primary-foreground/60 animate-shrink" />
            </div>
          )}

          {(mic.listening || entry) && (
            <EntryCard
              key={entry?.txnId ?? entry?.parsed.raw ?? "live"}
              entry={mic.listening ? null : entry}
              listening={mic.listening}
              interim={mic.interim}
              creditLabel={lang.credit}
              paidLabel={lang.paid}
              editing={editing}
              setEditing={setEditing}
              onSave={saveEdit}
              onClose={() => { setEntry(null); setEditing(false); }}
              customers={data.customers}
            />
          )}
        </div>

        <div className="mt-1 rounded-t-[28px] border-t border-border bg-card pb-[max(env(safe-area-inset-bottom),8px)] shadow-dock">
          <div className="mx-auto max-w-md space-y-2 px-4 pt-2">
            {micBlocked && (
              <p className="flex items-start gap-2 rounded-full bg-warn-soft px-4 py-2 text-sm font-medium text-warn">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                <span>Mic unavailable — allow microphone access, tap a sample chip, or type your command
                  {mic.errorCode && <span className="ml-1 text-xs text-muted-foreground">(error: {mic.errorCode})</span>}
                </span>
              </p>
            )}
            {mic.error === "no-speech" && !micBlocked && (
              <div className="flex items-center justify-between gap-3 rounded-2xl bg-warn-soft px-4 py-2.5 text-warn">
                <p className="min-w-0 text-sm font-medium">Shoor zyada hai — kripya phir se bolein / Too noisy — please repeat name and amount
                  {mic.errorCode && <span className="ml-1 text-xs text-muted-foreground">(error: {mic.errorCode})</span>}
                </p>
                <Button type="button" onClick={mic.start} className="shrink-0 rounded-full bg-warn px-3 py-1.5 text-sm font-bold text-primary-foreground">
                  Retry Mic
                </Button>
              </div>
            )}

            {mic.error === "other" && (
              <p className="rounded-2xl bg-warn-soft px-4 py-2 text-sm font-medium text-warn">
                Microphone interrupted — please try again.
                {mic.errorCode && <span className="ml-1 text-xs text-muted-foreground">(error: {mic.errorCode})</span>}
              </p>
            )}

            <div>
              <p className="mb-1 flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                <Sparkles className="size-3.5" /> Test Voice Sample
              </p>
              <div className="no-scrollbar -mx-4 flex justify-start gap-2 overflow-x-auto px-4">
                {lang.samples.map((s) => (
                  <button key={s} type="button" onClick={() => handleCommand(s)}
                    className="w-64 shrink-0 rounded-xl border border-border bg-secondary px-3 py-1.5 text-left text-[13px] leading-snug text-secondary-foreground active:scale-[0.98]">
                    “{s}”
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Button
                type="button"
                onClick={() => (mic.listening ? mic.stop() : mic.start())}
                aria-label={mic.listening ? "Listening... Tap to Finish" : "Tap to Speak"}
                variant={mic.listening ? "destructive" : "default"}
                className={cn("relative grid size-14 shrink-0 place-items-center rounded-full p-0 shadow-mic active:scale-95", !mic.listening && "bg-gradient-brand")}
              >
                {!mic.listening && !micBlocked && <span className="absolute inset-0 rounded-full bg-primary animate-mic-ring" aria-hidden />}
                {mic.listening && <span className="absolute inset-0 rounded-full bg-destructive animate-mic-ring" aria-hidden />}
                {mic.listening ? <SoundWave /> : micBlocked ? <MicOff className="relative size-6" /> : <Mic className="relative size-6" />}
              </Button>
              <form className="flex min-w-0 flex-1 items-center gap-2 rounded-full border border-input bg-background pl-4 pr-1.5"
                onSubmit={(e) => { e.preventDefault(); handleCommand(text); setText(""); }}>
                <input
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={mic.listening ? "Listening…" : "Type: Priya 120 rupaye udhaar"}
                  aria-label="Type a command"
                  className="min-w-0 flex-1 bg-transparent py-2.5 text-base outline-hidden placeholder:text-muted-foreground"
                />
                <button type="submit" aria-label="Send" disabled={!text.trim()}
                  className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground disabled:opacity-40">
                  <Send className="size-4" />
                </button>
              </form>
            </div>
            <p className="text-center text-xs font-medium text-muted-foreground">{mic.listening ? "Listening... Tap to Finish" : "Tap to Speak"}</p>
          </div>
        </div>
      </div>

      {receiptCustomer && (
        <ReceiptModal customer={receiptCustomer} data={data} langCode={langCode} onClose={() => setReceiptFor(null)} />
      )}
    </div>
  );
}

function LogoMark() {
  return (
    <svg viewBox="0 0 64 64" className="size-10 shrink-0" aria-hidden>
      <rect width="64" height="64" rx="16" className="fill-primary" />
      <rect x="24" y="12" width="16" height="26" rx="8" className="fill-primary-foreground" />
      <path d="M17 31a15 15 0 0 0 30 0" strokeWidth="4" fill="none" strokeLinecap="round" className="stroke-udhaar" />
      <path d="M32 46v7M24 53h16" strokeWidth="4" strokeLinecap="round" className="stroke-jama" />
    </svg>
  );
}

function SoundWave() {
  return (
    <span className="flex h-7 items-center gap-1" aria-hidden>
      {[0, 0.15, 0.3, 0.45, 0.6].map((d) => (
        <span key={d} className="h-full w-1 rounded-full bg-primary-foreground animate-wave" style={{ animationDelay: `${d}s` }} />
      ))}
    </span>
  );
}

function EntryCard(props: {
  entry: ActiveEntry | null; listening: boolean; interim: string; creditLabel: string; paidLabel: string;
  editing: boolean; setEditing: (v: boolean) => void; onSave: (name: string, amount: number, type: ParsedEntry["type"]) => void;
  onClose: () => void; customers: Customer[];
}) {
  const { entry, listening, interim, creditLabel, paidLabel, editing, setEditing, onSave, onClose, customers } = props;
  const p = entry?.parsed;
  const [name, setName] = useState(p?.customerName ?? "");
  const [amount, setAmount] = useState(p?.amount ? String(p.amount) : "");
  const [type, setType] = useState<ParsedEntry["type"]>(p?.type ?? "CREDIT");
  const amt = Number(amount);
  const valid = name.trim().length > 0 && Number.isFinite(amt) && amt > 0;

  return (
    <div className="rounded-[20px] border border-border bg-card p-4 shadow-card">
      <div className="flex items-start justify-between gap-3">
        <p role={listening ? "status" : undefined} aria-label={listening ? "Live transcript" : undefined} className="max-h-32 min-w-0 overflow-y-auto text-[15px] italic leading-snug text-muted-foreground">
          {listening && !p ? (interim || "Listening… bolo naam aur rakam") : `“${p?.raw ?? ""}”`}
        </p>
        {p && (
          <button type="button" onClick={onClose} aria-label="Close entry" className="shrink-0 rounded-full p-1 text-muted-foreground">
            <X className="size-4" />
          </button>
        )}
      </div>
      {p && !editing && (
        <>
          <div className="mt-3 flex flex-wrap gap-2">
            <Pill className="bg-secondary text-primary">
              {p.isNew && <UserPlus className="size-3.5" />}{p.customerName ?? "Unknown"}
            </Pill>
            <Pill className={p.type === "CREDIT" ? "bg-udhaar-soft text-udhaar-foreground" : "bg-jama-soft text-jama-foreground"}>
              {p.type === "CREDIT" ? creditLabel : paidLabel}
            </Pill>
            {p.items.map((it) => <Pill key={it} className="bg-muted text-foreground">{it}</Pill>)}
            <Pill className="bg-primary text-primary-foreground tabular-nums">{p.amount ? inr(p.amount) : "₹ —"}</Pill>
          </div>
          <div className="mt-3 flex justify-end">
            <button type="button" onClick={() => setEditing(true)} className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1.5 text-sm font-semibold">
              <Pencil className="size-3.5" /> Edit
            </button>
          </div>
        </>
      )}
      {p && editing && (
        <form className="mt-3 space-y-2" onSubmit={(e) => { e.preventDefault(); if (valid) onSave(name, amt, type); }}>
          {entry?.problem && <p className="text-sm font-medium text-warn">{entry.problem}</p>}
          <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-2">
            <input list="khata-customers" value={name} onChange={(e) => setName(e.target.value)} aria-label="Customer name" placeholder="Customer name"
              className="min-w-0 rounded-xl border border-input bg-background px-3 py-2.5 text-base" />
            <input value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} inputMode="decimal" aria-label="Amount" placeholder="₹ Amount"
              className="min-w-0 rounded-xl border border-input bg-background px-3 py-2.5 text-base tabular-nums" />
          </div>
          <datalist id="khata-customers">{customers.map((c) => <option key={c.id} value={c.name} />)}</datalist>
          <div className="flex items-center justify-between gap-2">
            <div className="flex rounded-full bg-muted p-1">
              {(["CREDIT", "PAYMENT"] as const).map((t) => (
                <button key={t} type="button" onClick={() => setType(t)} aria-pressed={type === t}
                  className={cn("rounded-full px-3 py-1 text-sm font-semibold", type === t && (t === "CREDIT" ? "bg-udhaar text-primary-foreground" : "bg-jama text-primary-foreground"))}>
                  {t === "CREDIT" ? creditLabel : paidLabel}
                </button>
              ))}
            </div>
            <button type="submit" disabled={!valid} className="rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground disabled:opacity-40">
              Save
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

function Pill({ children, className }: { children: React.ReactNode; className: string }) {
  return <span className={cn("inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-semibold", className)}>{children}</span>;
}

function ReceiptModal({ customer, data, langCode, onClose }: { customer: Customer; data: LedgerData; langCode: LangCode; onClose: () => void }) {
  const l = getLang(langCode);
  const bal = balanceOf(data, customer.id);
  const recent = data.txns.filter((t) => t.customerId === customer.id).sort((a, b) => b.at - a.at).slice(0, 3);
  const textBody = [
    `🧾 *AwaazKhata Receipt*`,
    l.greet(customer.name),
    "",
    ...recent.map((t) => `• ${format(t.at, "d MMM")} — ${t.type === "CREDIT" ? l.credit : l.paid} ${inr(t.amount)}${t.items.length ? ` (${t.items.join(", ")})` : ""}`),
    "",
    `*${l.balanceLine}: ${inr(Math.max(0, bal))}*`,
    l.closing,
  ].join("\n");
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(textBody); setCopied(true); } catch { setCopied(false); }
  };
  const share = async () => {
    try {
      if (navigator.share) { await navigator.share({ text: textBody }); return; }
    } catch { /* cancelled */ }
    window.open(`https://wa.me/?text=${encodeURIComponent(textBody)}`, "_blank", "noopener");
  };
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/40 sm:items-center" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="WhatsApp receipt" onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-[28px] bg-card p-5 shadow-card sm:rounded-[28px]">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-lg font-bold">Receipt for {customer.name}</h3>
          <button type="button" onClick={onClose} aria-label="Close receipt" className="rounded-full p-1.5 text-muted-foreground"><X className="size-5" /></button>
        </div>
        <pre className="whitespace-pre-wrap rounded-2xl bg-jama-soft p-4 font-sans text-[15px] leading-relaxed text-foreground">{textBody}</pre>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <button type="button" onClick={copy} className="inline-flex items-center justify-center gap-2 rounded-full border border-border py-3 text-base font-semibold">
            <Copy className="size-4" /> {copied ? "Copied!" : "Copy"}
          </button>
          <button type="button" onClick={share} className="inline-flex items-center justify-center gap-2 rounded-full bg-jama py-3 text-base font-semibold text-primary-foreground">
            <Share2 className="size-4" /> Share Receipt
          </button>
        </div>
      </div>
    </div>
  );
}
