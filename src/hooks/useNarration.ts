"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Reads a short script aloud with the browser's built-in SpeechSynthesis (TTS).
 * No audio files are downloaded or served: every listening item and speaking
 * prompt is synthesized locally from its original transcript. If the browser
 * has no speech synthesis, the caller can show the transcript as a fallback.
 */

export interface NarrationLine {
  /** Optional speaker label; each distinct speaker gets a different voice. */
  speaker?: string;
  text: string;
}

export interface NarrationOptions {
  onDone?: () => void;
  onError?: () => void;
}

function isSpeechSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof window.SpeechSynthesisUtterance !== "undefined"
  );
}

function chunkText(text: string, maxLength = 220): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const sentences = clean.match(/[^.!?]+[.!?]+["')\]]*|[^.!?]+$/g) ?? [clean];
  const chunks: string[] = [];

  const splitLong = (sentence: string): string[] => {
    if (sentence.length <= maxLength) return [sentence];
    const words = sentence.split(" ");
    const parts: string[] = [];
    let current = "";
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (candidate.length > maxLength && current) {
        parts.push(current);
        current = word;
      } else {
        current = candidate;
      }
    }
    if (current) parts.push(current);
    return parts;
  };

  let current = "";
  for (const raw of sentences) {
    for (const piece of splitLong(raw.trim())) {
      if (!piece) continue;
      const candidate = current ? `${current} ${piece}` : piece;
      if (candidate.length <= maxLength) {
        current = candidate;
      } else {
        if (current) chunks.push(current);
        current = piece;
      }
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

export function useNarration() {
  // null until feature detection runs in the browser, so callers can tell
  // "not checked yet" apart from "SpeechSynthesis is unavailable".
  const [supported, setSupported] = useState<boolean | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const runIdRef = useRef(0);

  useEffect(() => {
    setSupported(isSpeechSupported());
    return () => {
      runIdRef.current += 1;
      if (isSpeechSupported()) window.speechSynthesis.cancel();
    };
  }, []);

  const cancel = useCallback(() => {
    runIdRef.current += 1;
    if (isSpeechSupported()) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    setSpeaking(false);
  }, []);

  /**
   * Speaks the lines in order. Returns false when speech synthesis is not
   * available (the caller should then show the transcript).
   */
  const speak = useCallback((lines: NarrationLine[], options?: NarrationOptions): boolean => {
    if (!isSpeechSupported()) {
      options?.onError?.();
      return false;
    }
    const synth = window.speechSynthesis;
    runIdRef.current += 1;
    const runId = runIdRef.current;

    try {
      synth.cancel();
    } catch {
      // ignore
    }

    const speakers: string[] = [];
    for (const line of lines) {
      if (line.speaker && !speakers.includes(line.speaker)) speakers.push(line.speaker);
    }
    const narratorRole = speakers.length;

    const queue: { text: string; role: number }[] = [];
    for (const line of lines) {
      const role = line.speaker ? speakers.indexOf(line.speaker) : narratorRole;
      for (const chunk of chunkText(line.text)) queue.push({ text: chunk, role });
    }
    if (queue.length === 0) {
      return false;
    }

    let allVoices: SpeechSynthesisVoice[] = [];
    try {
      allVoices = synth.getVoices();
    } catch {
      allVoices = [];
    }
    const englishVoices = allVoices.filter((v) => v.lang.toLowerCase().startsWith("en"));
    const voices = englishVoices.length > 0 ? englishVoices : allVoices;

    let position = 0;
    let finished = false;
    let startedAny = false;
    setSpeaking(true);

    const finish = (ok: boolean) => {
      if (finished || runIdRef.current !== runId) return;
      finished = true;
      setSpeaking(false);
      if (ok) options?.onDone?.();
      else options?.onError?.();
    };

    const playNext = () => {
      if (finished || runIdRef.current !== runId) return;
      if (position >= queue.length) {
        finish(true);
        return;
      }
      const item = queue[position]!;
      position += 1;
      const utterance = new SpeechSynthesisUtterance(item.text);
      utterance.lang = "en-US";
      utterance.volume = 1;
      if (item.role === narratorRole) {
        utterance.rate = 0.93;
        utterance.pitch = 1;
      } else if (item.role === 0) {
        utterance.rate = 0.95;
        utterance.pitch = 0.95;
      } else {
        utterance.rate = 1;
        utterance.pitch = 1.1;
      }
      if (voices.length > 0) {
        const voice = voices[item.role % voices.length]!;
        utterance.voice = voice;
        if (voice.lang) utterance.lang = voice.lang;
      }
      utterance.onstart = () => {
        startedAny = true;
      };
      utterance.onend = () => {
        if (runIdRef.current !== runId) return;
        playNext();
      };
      utterance.onerror = (event) => {
        if (runIdRef.current !== runId) return;
        const code = (event as SpeechSynthesisErrorEvent).error;
        if (code === "interrupted" || code === "canceled") return;
        // Skip a failed chunk; if nothing ever played, report failure so the
        // caller can fall back to showing the transcript.
        if (position < queue.length) {
          playNext();
        } else {
          finish(startedAny);
        }
      };
      try {
        synth.speak(utterance);
      } catch {
        finish(false);
      }
    };

    // Some browsers need a tick after cancel() before the next speak().
    window.setTimeout(() => {
      if (runIdRef.current !== runId) return;
      try {
        if (synth.paused) synth.resume();
      } catch {
        // ignore
      }
      playNext();
    }, 50);

    return true;
  }, []);

  return { supported, speaking, speak, cancel };
}
