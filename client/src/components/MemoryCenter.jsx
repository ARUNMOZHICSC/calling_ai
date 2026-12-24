import { useState } from 'react';
import { BrainCircuit, Plus, Trash2 } from 'lucide-react';
import { api } from '../services/api';
import { Button, EmptyState, ErrorMessage, Field, Panel, TextAreaField } from './common';

export default function MemoryCenter({ memories, onChanged }) {
  const [form, setForm] = useState({ memoryType: 'note', title: '', memoryContent: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function add(event) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      await api('/memory', { method: 'POST', body: form });
      setForm({ memoryType: 'note', title: '', memoryContent: '' });
      await onChanged();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  async function remove(memory) {
    if (!window.confirm('Delete this AI memory?')) return;
    setError('');
    try {
      await api(`/memory/${memory._id}`, { method: 'DELETE', query: { confirm: 'true' } });
      await onChanged();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[360px_1fr]">
      <Panel title="Add a memory" subtitle="Save a note, preference, or context for future conversations.">
        <form onSubmit={add} className="space-y-4">
          <Field label="Type" value={form.memoryType} onChange={(event) => setForm({ ...form, memoryType: event.target.value })} required />
          <Field label="Title" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="Learning preference" />
          <TextAreaField label="Memory" value={form.memoryContent} onChange={(event) => setForm({ ...form, memoryContent: event.target.value })} required placeholder="I prefer short explanations with practical examples." />
          <ErrorMessage error={error} />
          <Button type="submit" loading={loading} className="w-full"><Plus className="h-4 w-4" /> Save memory</Button>
        </form>
      </Panel>
      <Panel title="AI memory" subtitle="Long-term context stored in your private account.">
        {memories.length === 0 ? <EmptyState icon={BrainCircuit} title="No memories yet" description="Saved notes, quizzes, plans, evaluations, and reports will appear here." /> : <div className="space-y-3">{memories.map((memory) => <div key={memory._id} className="rounded-xl border border-white/5 bg-black/20 p-4"><div className="flex items-start justify-between gap-3"><div><div className="text-xs uppercase tracking-wider text-jarvis-cyan">{memory.memoryType}</div><h3 className="mt-1 font-medium text-slate-100">{memory.title || 'Untitled memory'}</h3></div><button onClick={() => remove(memory)} className="rounded-lg p-2 text-slate-600 hover:bg-rose-500/10 hover:text-rose-300"><Trash2 className="h-4 w-4" /></button></div><pre className="mt-3 max-h-48 overflow-auto whitespace-pre-wrap text-xs leading-5 text-slate-400">{typeof memory.memoryContent === 'string' ? memory.memoryContent : JSON.stringify(memory.memoryContent, null, 2)}</pre><div className="mt-3 text-xs text-slate-600">{new Date(memory.createdAt).toLocaleString('en-IN')}</div></div>)}</div>}
      </Panel>
    </div>
  );
}
