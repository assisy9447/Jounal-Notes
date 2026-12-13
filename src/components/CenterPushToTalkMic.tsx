import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, Mic } from 'lucide-react';
import { TabName } from '../types/alba';
import type { VoiceJournalResponse } from '../types/voiceJournal';
import { blobToBase64, WavRecorder } from '../utils/wavRecorder';

interface CenterPushToTalkMicProps {
  activeTab: TabName;
  existingListNames: string[];
  onResultReady: (result: VoiceJournalResponse) => void;
  onQuickTapOpen: (errorMessage?: string) => void;
}

export function CenterPushToTalkMic({
  activeTab,
  existingListNames,
  onResultReady,
  onQuickTapOpen,
}: CenterPushToTalkMicProps) {
  const [isStarting, setIsStarting] = useState(false);
  const [isHolding, setIsHolding] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0);

  const isPressedRef = useRef(false);
  const pressStartedAtRef = useRef(0);
  const recorderRef = useRef<WavRecorder | null>(null);
  const timerRef = useRef<number | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const uploadAudio = useCallback(
    async (blob: Blob, mimeType: string) => {
      setIsProcessing(true);
      try {
        const audioBase64 = await blobToBase64(blob);
        const resp = await fetch('/api/voice-journal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            audioBase64,
            mimeType,
            languageMode: 'auto',
            activeTab,
            existingListNames,
            currentDateIso: new Date().toISOString().slice(0, 10),
          }),
        });
        const data = (await resp.json()) as Partial<VoiceJournalResponse> & { error?: string };
        if (!resp.ok || !data.extraction) {
          throw new Error(data.error || 'Could not process voice note.');
        }
        onResultReady({
          transcript: data.transcript ?? '',
          extraction: data.extraction,
        });
      } catch (err) {
        onQuickTapOpen(err instanceof Error ? err.message : 'Unable to process voice note.');
      } finally {
        setIsProcessing(false);
      }
    },
    [activeTab, existingListNames, onQuickTapOpen, onResultReady],
  );

  const finishRecording = useCallback(() => {
    if (!isPressedRef.current) return;
    isPressedRef.current = false;
    clearTimer();
    setIsStarting(false);
    setIsHolding(false);
    setSeconds(0);
    setAudioLevel(0);

    const recorder = recorderRef.current;
    recorderRef.current = null;
    if (!recorder) return;

    const result = recorder.stop();
    if (!result || result.durationMs < 300 || result.blob.size < 1000) {
      onQuickTapOpen();
      return;
    }
    if (result.rms < 0.0015) {
      onQuickTapOpen(
        'No voice audio was detected. Check that your microphone is unmuted, then hold and speak clearly.',
      );
      return;
    }
    void uploadAudio(result.blob, result.mimeType);
  }, [clearTimer, onQuickTapOpen, uploadAudio]);

  useEffect(() => {
    const handleGlobalPointerEnd = () => {
      if (isPressedRef.current) {
        finishRecording();
      }
    };
    window.addEventListener('pointerup', handleGlobalPointerEnd);
    window.addEventListener('pointercancel', handleGlobalPointerEnd);
    return () => {
      window.removeEventListener('pointerup', handleGlobalPointerEnd);
      window.removeEventListener('pointercancel', handleGlobalPointerEnd);
      clearTimer();
      recorderRef.current?.abort();
      recorderRef.current = null;
    };
  }, [clearTimer, finishRecording]);

  const handlePointerDown = async (e: React.PointerEvent<HTMLButtonElement>) => {
    if (isProcessing || isPressedRef.current) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unavailable
    }

    isPressedRef.current = true;
    pressStartedAtRef.current = Date.now();
    setIsStarting(true);

    const recorder = new WavRecorder();
    try {
      await recorder.start((lvl) => setAudioLevel(lvl));

      // Released before microphone finished initializing (quick tap or permission prompt)
      if (!isPressedRef.current) {
        recorder.abort();
        setIsStarting(false);
        setAudioLevel(0);
        const heldMs = Date.now() - pressStartedAtRef.current;
        if (heldMs < 600) {
          onQuickTapOpen();
        } else {
          onQuickTapOpen('Microphone is now ready! Press & hold the mic button while speaking.');
        }
        return;
      }

      recorderRef.current = recorder;
      setIsStarting(false);
      setIsHolding(true);
      setSeconds(0);
      timerRef.current = window.setInterval(() => {
        setSeconds((prev) => {
          if (prev >= 89) {
            finishRecording();
            return 90;
          }
          return prev + 1;
        });
      }, 1000);
    } catch (err) {
      recorder.abort();
      isPressedRef.current = false;
      setIsStarting(false);
      setIsHolding(false);
      setAudioLevel(0);
      const errMsg = err instanceof Error ? err.message : '';
      const errName = err instanceof DOMException ? err.name : '';
      const msg =
        errMsg === 'UNSUPPORTED'
          ? 'Microphone recording is not supported in this browser. Type your note instead.'
          : errName === 'NotFoundError'
            ? 'No microphone was found on this device. You can type or paste your note below.'
            : 'Microphone access was blocked. Allow microphone permission in your browser, or type your note below.';
      onQuickTapOpen(msg);
    }
  };

  const handlePointerRelease = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!isPressedRef.current) return;
    e.preventDefault();
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    finishRecording();
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-2 pointer-events-none">
      {/* Live status pill while starting, holding, or processing */}
      {(isStarting || isHolding || isProcessing) && (
        <div className="px-3.5 py-1.5 rounded-full bg-[#181818] text-white text-xs font-medium shadow-lg flex items-center gap-2 tab-enter">
          {isProcessing ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E6C79C]" />
              <span>Transcribing &amp; sorting…</span>
            </>
          ) : isStarting ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E6C79C]" />
              <span>Starting mic… keep holding</span>
            </>
          ) : (
            <>
              <span className="w-2 h-2 rounded-full bg-[#E89B84] animate-pulse" />
              <span className="font-mono tabular-nums">{formatTimer(seconds)}</span>
              <span className="text-white/75">EN / മലയാളം · Release to send</span>
            </>
          )}
        </div>
      )}

      {/* Centered Press & Talk Mic Button */}
      <button
        type="button"
        disabled={isProcessing}
        onPointerDown={(e) => void handlePointerDown(e)}
        onPointerUp={handlePointerRelease}
        onPointerCancel={handlePointerRelease}
        onContextMenu={(e) => e.preventDefault()}
        aria-label="Press and hold to talk (English or Malayalam)"
        title="Press and hold to talk in English or Malayalam, or tap to open journal panel"
        className={`pointer-events-auto relative select-none touch-none inline-flex items-center gap-2.5 h-14 px-5 rounded-full shadow-xl ring-4 ring-[#F7F5F2] transition-all cursor-pointer disabled:opacity-70 ${
          isHolding
            ? 'bg-[#B94A38] text-white scale-105'
            : isStarting
              ? 'bg-[#2B2B2B] text-white scale-98'
              : 'bg-[#181818] text-white hover:bg-[#2B2B2B] active:scale-95'
        }`}
      >
        {isHolding && (
          <span
            className="absolute inset-0 rounded-full bg-[#B94A38]/25 transition-transform duration-100 pointer-events-none"
            style={{ transform: `scale(${1.12 + audioLevel * 0.35})` }}
          />
        )}
        {isProcessing || isStarting ? (
          <Loader2 className="w-5 h-5 animate-spin text-[#E6C79C] relative z-10" />
        ) : (
          <Mic className={`w-5 h-5 relative z-10 ${isHolding ? 'text-white' : 'text-[#E6C79C]'}`} />
        )}
        <span className="relative z-10 text-xs font-semibold tracking-wide whitespace-nowrap">
          {isProcessing
            ? 'Processing…'
            : isHolding
              ? 'Listening…'
              : isStarting
                ? 'Starting…'
                : 'Press & Talk'}
        </span>
      </button>
    </div>
  );
}
