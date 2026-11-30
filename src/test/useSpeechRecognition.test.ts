import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";

type ResultEvent = { resultIndex: number; results: Array<{ 0: { transcript: string }; isFinal: boolean }> };
class FakeRecognition {
  static instances: FakeRecognition[] = [];
  lang = "";
  continuous = false;
  interimResults = false;
  maxAlternatives = 1;
  onresult: ((event: ResultEvent) => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  start = vi.fn();
  stop = vi.fn();
  abort = vi.fn(() => this.onend?.());
  constructor() { FakeRecognition.instances.push(this); }
  results(parts: Array<[string, boolean]>, resultIndex = 0) {
    this.onresult?.({ resultIndex, results: parts.map(([transcript, isFinal]) => ({ 0: { transcript }, isFinal })) });
  }
}
function current() {
  const rec = FakeRecognition.instances.at(-1);
  if (!rec) throw new Error("Recognition was not started");
  return rec;
}
function begin() {
  const onFinal = vi.fn();
  const hook = renderHook(({ lang }) => useSpeechRecognition(lang, onFinal), { initialProps: { lang: "hi-IN" } });
  act(() => hook.result.current.start());
  return { ...hook, onFinal, rec: current() };
}
beforeEach(() => {
  vi.useFakeTimers();
  FakeRecognition.instances = [];
  Object.defineProperty(window, "SpeechRecognition", { configurable: true, value: FakeRecognition });
});
afterEach(() => { cleanup(); vi.useRealTimers(); Reflect.deleteProperty(window, "SpeechRecognition"); });

describe("live microphone sessions", () => {
  it("enables continuous interim typing without committing while speaking", () => {
    const { result, rec, onFinal } = begin();
    expect(rec.continuous).toBe(true);
    expect(rec.interimResults).toBe(true);
    act(() => rec.results([["Sunita ji", false]]));
    expect(result.current.interim).toBe("Sunita ji");
    expect(onFinal).not.toHaveBeenCalled();
  });
  it("commits all cumulative final segments exactly once at end", () => {
    const { rec, onFinal } = begin();
    act(() => {
      rec.results([["Sunita ji", true]]);
      rec.results([["Sunita ji", true], ["paid 300 rupees", true]], 1);
      rec.results([["Sunita ji", true], ["paid 300 rupees", true]], 1);
      rec.onend?.();
      rec.onend?.();
    });
    expect(onFinal).toHaveBeenCalledExactlyOnceWith("Sunita ji paid 300 rupees");
  });
  it("manual finish calls stop not abort and waits for the final flush", () => {
    const { result, rec, onFinal } = begin();
    act(() => { rec.results([["Priya 120", false]]); result.current.stop(); result.current.stop(); });
    expect(rec.stop).toHaveBeenCalledTimes(1);
    expect(rec.abort).not.toHaveBeenCalled();
    expect(onFinal).not.toHaveBeenCalled();
    act(() => { rec.results([["Priya 120 rupees credit", true]]); rec.onend?.(); });
    expect(onFinal).toHaveBeenCalledExactlyOnceWith("Priya 120 rupees credit");
  });
  it("automatically finishes 2500ms after the last result, not before", () => {
    const { rec } = begin();
    act(() => rec.results([["Priya", false]]));
    act(() => vi.advanceTimersByTime(2000));
    act(() => rec.results([["Priya 120 rupees", false]]));
    act(() => vi.advanceTimersByTime(2499));
    expect(rec.stop).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(rec.stop).toHaveBeenCalledTimes(1);
  });
  it("does not impose a 2500ms initial empty-speech timeout", () => {
    const { rec, result } = begin();
    act(() => vi.advanceTimersByTime(10000));
    expect(rec.stop).not.toHaveBeenCalled();
    expect(result.current.error).toBeNull();
  });
  it("keeps interim-only text when the browser ends without final results", () => {
    const { rec, result, onFinal } = begin();
    act(() => { rec.results([["Priya 120 rupees credit", false]]); rec.onerror?.({ error: "no-speech" }); });
    expect(result.current.error).toBeNull();
    act(() => rec.onend?.());
    expect(onFinal).toHaveBeenCalledExactlyOnceWith("Priya 120 rupees credit");
    expect(result.current.error).toBeNull();
  });
  it.each(["no-speech", "audio-capture"])("only warns for empty speech at end and retains %s", (code) => {
    const { rec, result, onFinal } = begin();
    act(() => rec.onerror?.({ error: code }));
    expect(result.current.error).toBeNull();
    act(() => rec.onend?.());
    expect(result.current.error).toBe("no-speech");
    expect(result.current.errorCode).toBe(code);
    expect(onFinal).not.toHaveBeenCalled();
  });
  it("ignores stale callbacks and clears timers when changing languages", () => {
    const { rec, result, rerender, onFinal } = begin();
    act(() => rec.results([["Sunita 300 paid", true]]));
    rerender({ lang: "en-IN" });
    expect(rec.abort).toHaveBeenCalledTimes(1);
    act(() => result.current.start());
    const next = current();
    act(() => { rec.onend?.(); rec.onerror?.({ error: "audio-capture" }); vi.advanceTimersByTime(3000); });
    expect(next.lang).toBe("en-IN");
    expect(next.stop).not.toHaveBeenCalled();
    expect(result.current.listening).toBe(true);
    expect(result.current.error).toBeNull();
    expect(onFinal).not.toHaveBeenCalled();
  });
  it("guards rapid double starts and clears timers on unmount", () => {
    const { result, rec, unmount, onFinal } = begin();
    act(() => { result.current.start(); rec.results([["Priya 120", true]]); });
    expect(FakeRecognition.instances).toHaveLength(1);
    unmount();
    act(() => vi.advanceTimersByTime(3000));
    expect(rec.stop).not.toHaveBeenCalled();
    expect(onFinal).not.toHaveBeenCalled();
  });
  it("surfaces exact permission failures and clears them for retry", () => {
    const { rec, result } = begin();
    act(() => { rec.onerror?.({ error: "not-allowed" }); rec.onend?.(); });
    expect(result.current.error).toBe("blocked");
    expect(result.current.errorCode).toBe("not-allowed");
    act(() => result.current.start());
    expect(result.current.error).toBeNull();
    expect(result.current.errorCode).toBeNull();
  });
});
