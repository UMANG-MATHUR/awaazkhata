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
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [supported, setSupported] = useState(true);
  const recRef = useRef<AnyRec>(null);
  const isListeningRef = useRef(false);
  const stoppingRef = useRef(false);
  const finalTranscriptRef = useRef("");
  const interimTranscriptRef = useRef("");
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onFinalRef = useRef(onFinal);
  onFinalRef.current = onFinal;

  useEffect(() => { setSupported(!!getCtor()); }, []);

  const clearSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current !== null) clearTimeout(silenceTimerRef.current);
    silenceTimerRef.current = null;
  }, []);

  // Abort is cancellation only: language switches and unmounts never commit stale speech.
  const cancel = useCallback(() => {
    clearSilenceTimer();
    const rec = recRef.current;
    recRef.current = null;
    isListeningRef.current = false;
    stoppingRef.current = false;
    finalTranscriptRef.current = "";
    interimTranscriptRef.current = "";
    if (rec) {
      try { rec.abort(); } catch { /* already stopped */ }
    }
    setListening(false);
    setInterim("");
  }, [clearSilenceTimer]);

  // stop() flushes the browser's final result; onend owns the single commit.
  const stop = useCallback(() => {
    const rec = recRef.current;
    if (!rec || !isListeningRef.current || stoppingRef.current) return;
    clearSilenceTimer();
    stoppingRef.current = true;
    try { rec.stop(); } catch { rec.onend?.(); }
  }, [clearSilenceTimer]);

  useEffect(() => cancel, [lang, cancel]);

  const start = useCallback(() => {
    if (isListeningRef.current) return;
    setError(null);
    setErrorCode(null);
    const Ctor = getCtor();
    if (!Ctor) { setError("unsupported"); setSupported(false); return; }
    let rec: AnyRec;
    try { rec = new Ctor(); } catch { setError("unsupported"); return; }
    rec.lang = lang;
    rec.interimResults = true;
    rec.continuous = true;
    rec.maxAlternatives = 1;
    finalTranscriptRef.current = "";
    interimTranscriptRef.current = "";
    stoppingRef.current = false;
    setInterim("");
    const finalParts = new Map<number, string>();
    let sessionError: MicError = null;
    let sessionErrorCode: string | null = null;
    rec.onresult = (e: AnyRec) => {
      if (recRef.current !== rec) return;
      // Results are cumulative: index each final segment to avoid duplicate ledger entries.
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r?.isFinal) finalParts.set(i, (r?.[0]?.transcript ?? "").trim());
      }
      finalTranscriptRef.current = [...finalParts.entries()].sort(([a], [b]) => a - b).map(([, text]) => text).filter(Boolean).join(" ");
      const mids: string[] = [];
      for (let i = 0; i < e.results.length; i++) {
        const r = e.results[i];
        if (!r?.isFinal) mids.push(r?.[0]?.transcript ?? "");
      }
      interimTranscriptRef.current = mids.join(" ").trim();
      const transcript = [finalTranscriptRef.current, interimTranscriptRef.current].filter(Boolean).join(" ");
      setInterim(transcript);
      if (transcript.trim() && !stoppingRef.current) {
        clearSilenceTimer();
        silenceTimerRef.current = setTimeout(stop, 2500);
      }
    };
    rec.onerror = (e: AnyRec) => {
      if (recRef.current !== rec) return;
      const code = typeof e?.error === "string" ? e.error : "unknown";
      if (code === "aborted") return;
      sessionErrorCode = code;
      setErrorCode(code);
      if (code === "not-allowed" || code === "service-not-allowed") sessionError = "blocked";
      else if (code === "no-speech" || code === "audio-capture") sessionError = "no-speech";
      else sessionError = "other";
      // Empty-speech warnings wait for onend, after all results have arrived.
      if (sessionError !== "no-speech") setError(sessionError);
    };
    rec.onend = () => {
      if (recRef.current !== rec) return;
      clearSilenceTimer();
      recRef.current = null;
      isListeningRef.current = false;
      stoppingRef.current = false;
      setListening(false);
      // Some browsers end with only interim text; preserve it rather than losing the command.
      finalTranscriptRef.current = [finalTranscriptRef.current, interimTranscriptRef.current].filter(Boolean).join(" ").trim();
      setInterim("");
      if (finalTranscriptRef.current.trim()) {
        setError(sessionError === "no-speech" ? null : sessionError);
        onFinalRef.current(finalTranscriptRef.current);
      } else {
        setError(sessionError ?? "no-speech");
        setErrorCode(sessionErrorCode ?? "no-speech");
      }
    };
    // Set guards before start(), including for synchronous browser callbacks.
    recRef.current = rec;
    isListeningRef.current = true;
    setListening(true);
    try { rec.start(); } catch (cause) {
      cancel();
      setError("blocked");
      setErrorCode(cause instanceof Error ? cause.name : "start-failed");
    }
  }, [lang, cancel, clearSilenceTimer, stop]);

  return { listening, interim, error, errorCode, setError, supported, start, stop, cancel };
}
