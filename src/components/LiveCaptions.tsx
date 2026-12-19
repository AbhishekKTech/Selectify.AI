"use client";

import { useEffect, useRef, useState } from "react";

interface Recognizer {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: SpeechRecognitionResultList }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  abort(): void;
}

type SpeechWindow = Window & {
  SpeechRecognition?: new () => Recognizer;
  webkitSpeechRecognition?: new () => Recognizer;
};

// Preview only. The interview recorder owns the audio used for evaluation.
export default function LiveCaptions() {
  const [text, setText] = useState("");
  const [unavailable, setUnavailable] = useState(false);
  const display = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const browser = window as SpeechWindow;
    const Recognition = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    if (!Recognition) {
      setUnavailable(true);
      return;
    }

    let recognizer: Recognizer;
    try {
      recognizer = new Recognition();
      recognizer.lang = "en-IN";
      recognizer.continuous = true;
      recognizer.interimResults = true;
    } catch {
      setUnavailable(true);
      return;
    }

    let stopped = false;
    let restarts = 0;
    let timer: number;
    const fail = () => {
      stopped = true;
      setUnavailable(true);
    };
    const start = () => {
      if (stopped) return;
      try {
        recognizer.start();
      } catch {
        fail();
      }
    };

    recognizer.onresult = ({ results }) => {
      if (stopped) return;
      restarts = 0;
      // Interim hypotheses replace earlier words as recognition improves.
      const latest = Array.from(results).slice(-4)
        .map(result => result[0]?.transcript.trim())
        .filter(Boolean).join(" ");
      setText(latest.split(/\s+/).slice(-45).join(" "));
    };
    recognizer.onerror = ({ error }) => {
      if (error !== "no-speech" && error !== "network") fail();
    };
    recognizer.onend = () => {
      if (stopped) return;
      if (++restarts > 3) return fail();
      timer = window.setTimeout(start, 350 * restarts);
    };
    start();

    return () => {
      stopped = true;
      window.clearTimeout(timer);
      recognizer.onresult = recognizer.onerror = recognizer.onend = null;
      recognizer.abort();
    };
  }, []);

  useEffect(() => {
    const box = display.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [text]);

  return (
    <p ref={display} aria-label="Live captions" dir="auto"
      className="max-h-[4.75rem] overflow-hidden rounded-xl bg-black/80 px-3 py-2 text-center text-sm font-medium leading-5 text-white shadow-sm [overflow-wrap:anywhere]">
      {unavailable ? "Live captions unavailable" : text || "Listening…"}
    </p>
  );
}
