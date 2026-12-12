'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

/** 브라우저 내장 Web Speech API만 사용합니다. 음성은 서버로 보내거나 저장하지 않습니다. */

type RecognitionAlternative = { transcript: string };
type RecognitionResult = { isFinal: boolean; 0: RecognitionAlternative; length: number };
type RecognitionEvent = {
  resultIndex: number;
  results: { length: number; [index: number]: RecognitionResult };
};
type RecognitionErrorEvent = { error: string };

type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

type RecognitionConstructor = new () => Recognition;

function getRecognitionConstructor(): RecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const holder = window as unknown as {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  };
  return holder.SpeechRecognition ?? holder.webkitSpeechRecognition ?? null;
}

function pickKoreanVoice(): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices();
  return (
    voices.find((voice) => voice.lang === 'ko-KR' && /google|natural|online/i.test(voice.name)) ??
    voices.find((voice) => voice.lang.startsWith('ko')) ??
    null
  );
}

const noopSubscribe = () => () => undefined;

function useBrowserSupport(check: () => boolean): boolean {
  return useSyncExternalStore(noopSubscribe, check, () => false);
}

const hasSpeechSynthesis = () => typeof window !== 'undefined' && 'speechSynthesis' in window;
const hasRecognition = () => getRecognitionConstructor() !== null;

export function useSpeaker() {
  const supported = useBrowserSupport(hasSpeechSynthesis);
  const [speaking, setSpeaking] = useState(false);
  const tokenRef = useRef(0);

  useEffect(() => {
    if (!hasSpeechSynthesis()) return;
    window.speechSynthesis.getVoices();
    return () => {
      tokenRef.current += 1;
      window.speechSynthesis.cancel();
    };
  }, []);

  const speak = useCallback((text: string, onEnd?: () => void) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      onEnd?.();
      return;
    }
    tokenRef.current += 1;
    const token = tokenRef.current;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'ko-KR';
    utterance.rate = 1;
    const voice = pickKoreanVoice();
    if (voice) utterance.voice = voice;
    let finished = false;
    const finish = () => {
      if (finished || token !== tokenRef.current) return;
      finished = true;
      setSpeaking(false);
      onEnd?.();
    };
    utterance.onend = finish;
    utterance.onerror = finish;
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
    // 일부 브라우저는 onend가 오지 않으므로 글자 수 기반 안전 타이머를 둡니다.
    window.setTimeout(finish, Math.max(4000, text.length * 220));
  }, []);

  const stop = useCallback(() => {
    tokenRef.current += 1;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }, []);

  return { supported, speaking, speak, stop };
}

export function useDictation(onFinalText: (text: string) => void) {
  const supported = useBrowserSupport(hasRecognition);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<Recognition | null>(null);
  const wantListeningRef = useRef(false);
  const onFinalRef = useRef(onFinalText);

  useEffect(() => {
    onFinalRef.current = onFinalText;
  }, [onFinalText]);

  useEffect(() => {
    return () => {
      wantListeningRef.current = false;
      recognitionRef.current?.abort();
    };
  }, []);

  const start = useCallback(() => {
    const Constructor = getRecognitionConstructor();
    if (!Constructor) {
      setError('이 브라우저는 음성 인식을 지원하지 않습니다. 크롬·엣지를 쓰거나 직접 입력해 주세요.');
      return;
    }
    recognitionRef.current?.abort();
    const recognition = new Constructor();
    recognition.lang = 'ko-KR';
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.onresult = (event) => {
      let pending = '';
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        const text = result[0]?.transcript ?? '';
        if (result.isFinal) onFinalRef.current(text.trim());
        else pending += text;
      }
      setInterim(pending);
    };
    recognition.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        wantListeningRef.current = false;
        setError('마이크 권한이 없습니다. 주소창의 마이크 권한을 허용하거나 직접 입력해 주세요.');
      } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
        setError('음성 인식이 잠시 끊겼습니다. 계속 말하거나 직접 입력해 주세요.');
      }
    };
    recognition.onend = () => {
      setInterim('');
      if (wantListeningRef.current) {
        try {
          recognition.start();
          return;
        } catch {
          // 재시작 실패 시 아래에서 종료 처리
        }
      }
      setListening(false);
    };
    recognitionRef.current = recognition;
    wantListeningRef.current = true;
    setError(null);
    try {
      recognition.start();
      setListening(true);
    } catch {
      setError('음성 인식을 시작하지 못했습니다. 직접 입력해 주세요.');
    }
  }, []);

  const stop = useCallback(() => {
    wantListeningRef.current = false;
    recognitionRef.current?.stop();
    setListening(false);
    setInterim('');
  }, []);

  return { supported, listening, interim, error, start, stop };
}
