import { useCallback, useEffect, useState } from "react";

export function useSpeechSynthesis() {
  const [available, setAvailable] = useState(false);
  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    setAvailable(typeof window !== "undefined" && "speechSynthesis" in window);
    try { setEnabled(localStorage.getItem("awaazkhata_tts") !== "off"); } catch { /* ignore */ }
  }, []);

  const toggle = useCallback(() => {
    setEnabled((v) => {
      const next = !v;
      try { localStorage.setItem("awaazkhata_tts", next ? "on" : "off"); } catch { /* ignore */ }
      if (!next && typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
      return next;
    });
  }, []);

  const speak = useCallback((text: string, lang: string) => {
    if (!enabled || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang;
      u.rate = 1;
      window.speechSynthesis.speak(u);
    } catch { /* TTS unavailable */ }
  }, [enabled]);

  return { available, enabled, toggle, speak };
}
