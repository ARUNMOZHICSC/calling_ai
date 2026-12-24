import { useCallback, useRef, useState } from 'react';

export function useVoice(language = 'en-US') {
  const recognitionRef = useRef(null);
  const callbackRef = useRef(null);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState('');
  const Recognition = typeof window !== 'undefined'
    ? window.SpeechRecognition || window.webkitSpeechRecognition
    : null;
  const supported = Boolean(Recognition && window.speechSynthesis);

  const stop = useCallback(() => {
    recognitionRef.current?.stop();
    setListening(false);
  }, []);

  const start = useCallback((onResult) => {
    setError('');
    if (!Recognition) {
      setError('Speech recognition is not supported in this browser. Use text chat instead.');
      return;
    }
    callbackRef.current = onResult;
    const recognition = new Recognition();
    recognitionRef.current = recognition;
    recognition.lang = language;
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.onresult = (event) => {
      const text = Array.from(event.results).map((result) => result[0].transcript).join('');
      if (event.results[event.results.length - 1].isFinal) callbackRef.current?.(text);
    };
    recognition.onerror = (event) => {
      setError(event.error === 'not-allowed' ? 'Microphone permission was denied.' : `Voice input error: ${event.error}.`);
      setListening(false);
    };
    recognition.onend = () => setListening(false);
    recognition.start();
    setListening(true);
  }, [Recognition, language]);

  const speak = useCallback((text, nextLanguage = language) => {
    if (!window.speechSynthesis) {
      setError('Text-to-speech is not supported in this browser.');
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = nextLanguage;
    utterance.rate = 1;
    window.speechSynthesis.speak(utterance);
  }, [language]);

  return { supported, listening, error, start, stop, speak };
}
