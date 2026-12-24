import { useState } from 'react';
import { Check, Plus, Trash2, CalendarDays } from 'lucide-react';
import { api, isoFromLocal } from '../services/api';
import { Button, EmptyState, ErrorMessage, Field, Panel, SelectField } from './common';

const categories = ['coding', 'study', 'college', 'interview', 'personal', 'projects', 'other'];

export default function TaskManager({ tasks, onChanged }) {
  const [form, setForm] = useState({ title: '', category: 'coding', priority: 'medium', dueDate: '', recurringRule: 'none' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function addTask(event) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      await api('/tasks', { method: 'POST', body: { ...form, dueDate: isoFromLocal(form.dueDate) } });
      setForm({ title: '', category: 'coding', priority: 'medium', dueDate: '', recurringRule: 'none' });
      await onChanged();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  async function complete(task) {
    setError('');
    try {
      await api(`/tasks/${task._id}/complete`, { method: 'POST' });
      await onChanged();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function remove(task) {
    if (!window.confirm(`Delete “${task.title}”? This cannot be undone.`)) return;
    setError('');
    try {
      await api(`/tasks/${task._id}`, { method: 'DELETE', query: { confirm: 'true' } });
      await onChanged();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[380px_1fr]">
      <Panel title="Create a task" subtitle="Add it manually or ask JARVIS in natural language.">
        <form onSubmit={addTask} className="space-y-4">
          <Field label="Task" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} required placeholder="Practise JavaScript promises" />
          <div className="grid grid-cols-2 gap-3">
            <SelectField label="Category" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>
              {categories.map((category) => <option key={category} value={category}>{category}</option>)}
            </SelectField>
            <SelectField label="Priority" value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value })}>
              <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option>
            </SelectField>
          </div>
          <Field label="Due date and time" type="datetime-local" value={form.dueDate} onChange={(event) => setForm({ ...form, dueDate: event.target.value })} />
          <SelectField label="Repeat" value={form.recurringRule} onChange={(event) => setForm({ ...form, recurringRule: event.target.value })}>
            <option value="none">Does not repeat</option><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option>
          </SelectField>
          <ErrorMessage error={error} />
          <Button type="submit" loading={loading} className="w-full"><Plus className="h-4 w-4" /> Add task</Button>
        </form>
      </Panel>
      <Panel title="Your tasks" subtitle={`${tasks.filter((task) => task.status !== 'completed').length} pending · ${tasks.filter((task) => task.status === 'completed').length} completed`}>
        {tasks.length === 0 ? <EmptyState icon={CalendarDays} title="No tasks yet" description="Create your first task or tell JARVIS what you need to do." /> : (
          <div className="space-y-3">
            {tasks.map((task) => (
              <div key={task._id} className="flex flex-col gap-3 rounded-xl border border-white/5 bg-black/20 p-4 sm:flex-row sm:items-center">
                <button onClick={() => complete(task)} disabled={task.status === 'completed'} className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition ${task.status === 'completed' ? 'border-emerald-400 bg-emerald-400/20 text-emerald-300' : 'border-slate-600 text-transparent hover:border-jarvis-cyan hover:text-jarvis-cyan'}`} aria-label="Complete task">
                  <Check className="h-4 w-4" />
                </button>
                <div className="min-w-0 flex-1">
                  <div className={`font-medium ${task.status === 'completed' ? 'text-slate-500 line-through' : 'text-slate-100'}`}>{task.title}</div>
                  <div className="mt-1 flex flex-wrap gap-2 text-xs text-slate-500">
                    <span className="rounded-full bg-white/5 px-2 py-1">{task.category}</span>
                    <span className="rounded-full bg-white/5 px-2 py-1">{task.priority} priority</span>
                    {task.dueDate && <span>{new Date(task.dueDate).toLocaleString('en-IN')}</span>}
                    {task.recurringRule !== 'none' && <span>Repeats {task.recurringRule}</span>}
                  </div>
                </div>
                <button onClick={() => remove(task)} className="self-start rounded-lg p-2 text-slate-600 hover:bg-rose-500/10 hover:text-rose-300 sm:self-auto" aria-label="Delete task"><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}
