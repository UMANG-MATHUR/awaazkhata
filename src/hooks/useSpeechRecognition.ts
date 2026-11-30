import { useCallback, useEffect, useRef, useState } from "react";

export type MicError = "blocked" | "unsupported" | "no-speech" | "other" | null;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRec = any;

function getCtor(): (new () => AnyRec) | null {
  if (typeof window === "undefined") return null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const w = window as any;
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function useSpeechRecognition(lang: string, onFinal: (text: string) => void) {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<MicError>(null);
  const [supported, setSupported] = useState(true);
  const recRef = useRef<AnyRec>(null);
  const isListeningRef = useRef(false);
  const gotResultRef = useRef(false);
  const onFinalRef = useRef(onFinal);
  onFinalRef.current = onFinal;

  useEffect(() => { setSupported(!!getCtor()); }, []);

  const stop = useCallback(() => {
    const rec = recRef.current;
    if (rec) {
      try { rec.abort(); } catch { /* already stopped */ }
    }
    recRef.current = null;
    isListeningRef.current = false;
    setListening(false);
  }, []);

  // Language switch: abort any live session so the next start uses the new lang.
  useEffect(() => stop, [lang, stop]);

  const start = useCallback(() => {
    if (isListeningRef.current) return;
    const Ctor = getCtor();
    if (!Ctor) { setError("unsupported"); setSupported(false); return; }
    let rec: AnyRec;
    try { rec = new Ctor(); } catch { setError("unsupported"); return; }
    rec.lang = lang;
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    gotResultRef.current = false;
    rec.onresult = (e: AnyRec) => {
      let fin = "", mid = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        const txt = r?.[0]?.transcript ?? "";
        if (r?.isFinal) fin += txt; else mid += txt;
      }
      setInterim(mid || fin);
      if (fin.trim()) { gotResultRef.current = true; onFinalRef.current(fin.trim()); }
    };
    rec.onerror = (e: AnyRec) => {
      const err = e?.error;
      if (err === "not-allowed" || err === "service-not-allowed") setError("blocked");
      else if (err === "no-speech" || err === "audio-capture") setError("no-speech");
      else if (err !== "aborted") setError("other");
    };
    rec.onend = () => {
      isListeningRef.current = false;
      recRef.current = null;
      setListening(false);
      setInterim("");
      setError((prev) => (prev === null && !gotResultRef.current ? "no-speech" : prev));
    };
    try {
      rec.start();
      recRef.current = rec;
      isListeningRef.current = true;
      setError(null);
      setListening(true);
    } catch {
      isListeningRef.current = false;
      setError("blocked");
    }
  }, [lang]);

  return { listening, interim, error, setError, supported, start, stop };
}
