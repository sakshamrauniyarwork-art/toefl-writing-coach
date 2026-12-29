"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Microphone capture for the Speaking section, kept entirely in the browser:
 * - MediaRecorder records the answer for an in-memory playback preview.
 * - SpeechRecognition (when the browser provides it) transcribes the answer so
 *   the offline practice rater has text to score.
 * - When recognition is unavailable or fails (e.g., offline network errors),
 *   the student can simply type or edit the transcript in the UI.
 *
 * Audio is never uploaded and never written to localStorage. Object URLs are
 * revoked when the next recording starts or the item is reset.
 */

interface RecognitionAlternative {
  transcript: string;
  confidence: number;
}
interface RecognitionResult {
  isFinal: boolean;
  length: number;
  [index: number]: RecognitionAlternative;
}
interface RecognitionResultList {
  length: number;
  [index: number]: RecognitionResult;
}
interface RecognitionEventLike {
  resultIndex: number;
  results: RecognitionResultList;
}
interface RecognitionErrorEventLike {
  error: string;
}
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: RecognitionEventLike) => void) | null;
  onerror: ((event: RecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function cleanTranscript(text: string): string {
  return text.replace(/\s+/g, " ").replace(/\s+([,.!?;:])/g, "$1").trim();
}

export interface CaptureStartOptions {
  onTranscript?: (transcript: string) => void;
}

export function useSpeakingCapture() {
  const [recording, setRecording] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [mediaSupported, setMediaSupported] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [transcript, setTranscript] = useState("");
  const [audioUrl, setAudioUrl] = useState<string | null>(null);

  const activeRef = useRef(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const committedRef = useRef("");
  const sessionFinalRef = useRef("");
  const recognitionFailedRef = useRef(false);
  const restartTimerRef = useRef<number | null>(null);
  const onTranscriptRef = useRef<((transcript: string) => void) | undefined>(undefined);
  const audioUrlRef = useRef<string | null>(null);

  useEffect(() => {
    setSpeechSupported(Boolean(getRecognitionCtor()));
    setMediaSupported(
      typeof navigator !== "undefined" &&
        Boolean(navigator.mediaDevices?.getUserMedia) &&
        typeof MediaRecorder !== "undefined",
    );
    return () => {
      cleanup();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const revokeAudio = useCallback(() => {
    if (audioUrlRef.current) {
      try {
        URL.revokeObjectURL(audioUrlRef.current);
      } catch {
        // ignore
      }
      audioUrlRef.current = null;
    }
    setAudioUrl(null);
  }, []);

  function cleanup() {
    activeRef.current = false;
    recognitionFailedRef.current = true;
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    if (recognition) {
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      recognition.onstart = null;
      try {
        recognition.abort();
      } catch {
        // ignore
      }
    }
    const recorder = recorderRef.current;
    recorderRef.current = null;
    if (recorder && recorder.state !== "inactive") {
      recorder.ondataavailable = null;
      recorder.onstop = null;
      recorder.onerror = null;
      try {
        recorder.stop();
      } catch {
        // ignore
      }
    }
    const stream = streamRef.current;
    streamRef.current = null;
    if (stream) {
      try {
        stream.getTracks().forEach((track) => track.stop());
      } catch {
        // ignore
      }
    }
  }

  const stop = useCallback(() => {
    activeRef.current = false;
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    if (recognition) {
      recognition.onend = null;
      try {
        recognition.stop();
      } catch {
        // ignore
      }
    }
    const recorder = recorderRef.current;
    recorderRef.current = null;
    if (recorder && recorder.state !== "inactive") {
      try {
        recorder.stop();
      } catch {
        // ignore
      }
    } else {
      const stream = streamRef.current;
      streamRef.current = null;
      if (stream) {
        try {
          stream.getTracks().forEach((track) => track.stop());
        } catch {
          // ignore
        }
      }
    }
    setRecording(false);
  }, []);

  const reset = useCallback(() => {
    cleanup();
    setRecording(false);
    setError(null);
    setTranscript("");
    committedRef.current = "";
    sessionFinalRef.current = "";
    chunksRef.current = [];
    revokeAudio();
  }, [revokeAudio]);

  const start = useCallback(
    async (options?: CaptureStartOptions): Promise<void> => {
      // Stop anything from a previous attempt without clearing the preview.
      cleanup();
      setError(null);
      revokeAudio();

      activeRef.current = true;
      recognitionFailedRef.current = false;
      committedRef.current = "";
      sessionFinalRef.current = "";
      chunksRef.current = [];
      onTranscriptRef.current = options?.onTranscript;
      setRecording(true);

      // 1) Microphone recording (playback preview + confirms mic access).
      if (mediaSupported) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          if (!activeRef.current) {
            stream.getTracks().forEach((track) => track.stop());
            return;
          }
          streamRef.current = stream;
          const recorder = new MediaRecorder(stream);
          recorderRef.current = recorder;
          recorder.ondataavailable = (event) => {
            if (event.data && event.data.size > 0) chunksRef.current.push(event.data);
          };
          recorder.onstop = () => {
            try {
              stream.getTracks().forEach((track) => track.stop());
            } catch {
              // ignore
            }
            if (streamRef.current === stream) streamRef.current = null;
            const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
            chunksRef.current = [];
            if (blob.size > 0) {
              try {
                if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
                const url = URL.createObjectURL(blob);
                audioUrlRef.current = url;
                setAudioUrl(url);
              } catch {
                // Preview is optional.
              }
            }
          };
          recorder.onerror = () => {
            setError("The microphone stopped unexpectedly. You can type what you said below.");
          };
          recorder.start();
        } catch {
          if (activeRef.current) {
            setError(
              "Microphone access was blocked or is unavailable. You can still type what you said in the transcript box.",
            );
          }
        }
      } else {
        setError(
          "Audio recording is not supported in this browser. Type what you said in the transcript box so the rater can score it.",
        );
      }

      if (!activeRef.current) return;

      // 2) Speech recognition for the transcript (optional per browser/network).
      const Ctor = getRecognitionCtor();
      if (!Ctor) return;

      let recognition: SpeechRecognitionLike;
      try {
        recognition = new Ctor();
      } catch {
        return;
      }
      recognitionRef.current = recognition;
      recognition.lang = "en-US";
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      const emit = (text: string) => {
        const combined = cleanTranscript(text);
        setTranscript(combined);
        onTranscriptRef.current?.(combined);
      };

      recognition.onresult = (event) => {
        if (!activeRef.current) return;
        let finalText = "";
        let interimText = "";
        for (let i = 0; i < event.results.length; i++) {
          const result = event.results[i]!;
          const text = result[0]?.transcript ?? "";
          if (result.isFinal) finalText += ` ${text}`;
          else interimText += ` ${text}`;
        }
        sessionFinalRef.current = finalText.trim();
        const combined = cleanTranscript(`${committedRef.current} ${finalText} ${interimText}`);
        emit(combined);
      };

      recognition.onerror = (event) => {
        if (!activeRef.current) return;
        const code = event.error;
        if (code === "no-speech" || code === "aborted") return;
        recognitionFailedRef.current = true;
        if (code === "not-allowed" || code === "service-not-allowed") {
          setError(
            "Speech recognition was blocked. Allow microphone access or type your answer in the transcript box below before submitting.",
          );
        } else if (code === "network") {
          setError(
            "Speech recognition needs a network connection in this browser. Type or edit your answer in the transcript box below before submitting.",
          );
        } else {
          setError(
            "Speech recognition stopped. Type or edit your answer in the transcript box below before submitting.",
          );
        }
      };

      recognition.onend = () => {
        if (!activeRef.current || recognitionFailedRef.current) return;
        if (recognitionRef.current !== recognition) return;
        // Keep listening to the end of the response window, preserving words.
        committedRef.current = cleanTranscript(
          `${committedRef.current} ${sessionFinalRef.current}`,
        );
        sessionFinalRef.current = "";
        restartTimerRef.current = window.setTimeout(() => {
          if (!activeRef.current || recognitionFailedRef.current) return;
          if (recognitionRef.current !== recognition) return;
          try {
            recognition.start();
          } catch {
            // Restart can fail once the page has lost focus; stop quietly.
            recognitionFailedRef.current = true;
          }
        }, 150);
      };

      try {
        recognition.start();
      } catch {
        setError(
          "Speech recognition could not start. Type or edit your answer in the transcript box below before submitting.",
        );
      }
    },
    [mediaSupported, revokeAudio],
  );

  return {
    recording,
    speechSupported,
    mediaSupported,
    error,
    transcript,
    audioUrl,
    start,
    stop,
    reset,
    clearError: () => setError(null),
  };
}
