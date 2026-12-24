import { useState } from 'react';
import { Mic, MicOff, Volume2 } from 'lucide-react';
import { api } from '../services/api';
import { useVoice } from '../hooks/useVoice';
import { useAuth } from '../context/AuthContext';
import { Button, ErrorMessage, Panel } from './common';

export default function VoiceConsole() {
  const { user } = useAuth();
  const language = user?.voiceSettings?.language || 'en-US';
  const voice = useVoice(language);
  const [transcript, setTranscript] = useState('');
  const [response, setResponse] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleTranscript(text) {
    setTranscript(text);
    setLoading(true);
    setError('');
    try {
      const result = await api('/agent/chat', { method: 'POST', body: { message: text } });
      setResponse(result.response);
      voice.speak(result.response, language);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Panel title="Voice assistant" subtitle="Speak naturally in English or Tamil. JARVIS can listen, respond, and read replies aloud.">
      <div className="flex flex-col items-center py-8 text-center">
        <button
          onClick={() => voice.listening ? voice.stop() : voice.start(handleTranscript)}
          className={`relative flex h-32 w-32 items-center justify-center rounded-full border transition ${voice.listening ? 'border-rose-400 bg-rose-500/20 text-rose-300' : 'border-jarvis-cyan/40 bg-jarvis-cyan/10 text-jarvis-cyan shadow-glow'}`}
          aria-label={voice.listening ? 'Stop listening' : 'Start voice input'}
        >
          {voice.listening ? <MicOff className="h-12 w-12" /> : <Mic className="h-12 w-12" />}
          {voice.listening && <span className="absolute inset-0 animate-ping rounded-full border border-rose-400/30" />}
        </button>
        <h3 className="mt-6 font-display text-xl text-white">{voice.listening ? 'Listening…' : loading ? 'JARVIS is thinking…' : 'Tap the microphone and speak'}</h3>
        <p className="mt-2 text-sm text-slate-500">{language === 'ta-IN' ? 'தமிழ்' : 'English'} · {voice.supported ? 'Voice ready' : 'Browser voice support unavailable'}</p>
        <div className="mt-6 flex h-8 items-end gap-1">
          {[12, 24, 16, 30, 20].map((height, index) => <span key={index} className={`w-1 rounded-full bg-jarvis-cyan ${voice.listening ? 'animate-pulse' : 'opacity-30'}`} style={{ height, animationDelay: `${index * 120}ms` }} />)}
        </div>
      </div>
      <ErrorMessage error={error || voice.error} />
      {transcript && <div className="mt-5 rounded-xl border border-white/5 bg-black/20 p-4"><div className="mb-2 text-xs uppercase tracking-wider text-slate-500">You said</div><p className="text-sm text-slate-200">{transcript}</p></div>}
      {response && <div className="mt-3 rounded-xl border border-jarvis-cyan/10 bg-jarvis-cyan/5 p-4"><div className="mb-2 flex items-center gap-2 text-xs uppercase tracking-wider text-jarvis-cyan"><Volume2 className="h-4 w-4" /> JARVIS</div><p className="whitespace-pre-wrap text-sm leading-6 text-slate-200">{response}</p><Button variant="ghost" className="mt-3" onClick={() => voice.speak(response, language)}><Volume2 className="h-4 w-4" /> Play again</Button></div>}
      <p className="mt-6 text-center text-xs leading-5 text-slate-600">Browser speech recognition availability depends on your browser. Text chat is always available as a fallback.</p>
    </Panel>
  );
}
