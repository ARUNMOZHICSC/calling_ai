import { useRef, useState } from 'react';
import { Bot, Send, User, Wrench } from 'lucide-react';
import { api } from '../services/api';
import { Button, ErrorMessage, Panel, TextAreaField } from './common';

export default function AIChat() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const sessionRef = useRef(`browser-${globalThis.crypto?.randomUUID?.() || Date.now().toString(36)}`);

  async function send(event) {
    event.preventDefault();
    if (!input.trim()) return;
    const message = input.trim();
    setInput('');
    setError('');
    setMessages((current) => [...current, { role: 'user', content: message }]);
    setLoading(true);
    try {
      const result = await api('/agent/chat', { method: 'POST', body: { message, sessionId: sessionRef.current } });
      setMessages((current) => [...current, { role: 'assistant', content: result.response, tools: result.toolCalls }]);
    } catch (requestError) {
      setError(requestError.message);
      setMessages((current) => current.slice(0, -1));
      setInput(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Panel title="Talk to JARVIS" subtitle="Ask for tasks, reminders, study help, interview practice, or a daily report." className="flex min-h-[650px] flex-col">
      <div className="scrollbar-thin flex-1 space-y-4 overflow-y-auto pr-2" style={{ maxHeight: '520px' }}>
        {messages.length === 0 && (
          <div className="flex h-full min-h-64 flex-col items-center justify-center text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-jarvis-cyan/10 text-jarvis-cyan"><Bot className="h-8 w-8" /></div>
            <h3 className="font-display text-xl text-white">What can I help you with?</h3>
            <p className="mt-2 max-w-md text-sm text-slate-500">Try “Add a task for tomorrow to practise React” or “What tasks are pending today?”</p>
          </div>
        )}
        {messages.map((message, index) => (
          <div key={index} className={`flex gap-3 ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            {message.role === 'assistant' && <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-jarvis-cyan/10 text-jarvis-cyan"><Bot className="h-4 w-4" /></div>}
            <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-6 ${message.role === 'user' ? 'bg-jarvis-cyan text-black' : 'border border-white/5 bg-black/30 text-slate-200'}`}>
              <div className="whitespace-pre-wrap">{message.content}</div>
              {message.tools?.length > 0 && (
                <div className="mt-3 flex items-center gap-2 border-t border-white/10 pt-2 text-xs opacity-70"><Wrench className="h-3 w-3" /> {message.tools.map((tool) => tool.name).join(', ')}</div>
              )}
            </div>
            {message.role === 'user' && <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/10 text-slate-300"><User className="h-4 w-4" /></div>}
          </div>
        ))}
        {loading && <div className="flex items-center gap-2 text-sm text-slate-500"><span className="h-2 w-2 animate-pulse rounded-full bg-jarvis-cyan" /> JARVIS is thinking…</div>}
      </div>
      <form onSubmit={send} className="mt-5 space-y-3 border-t border-white/5 pt-5">
        <TextAreaField label="Message JARVIS" value={input} onChange={(event) => setInput(event.target.value)} placeholder="JARVIS, remind me to study JavaScript at 9 AM…" />
        <ErrorMessage error={error} />
        <div className="flex justify-end"><Button type="submit" loading={loading}><Send className="h-4 w-4" /> Send</Button></div>
      </form>
    </Panel>
  );
}
