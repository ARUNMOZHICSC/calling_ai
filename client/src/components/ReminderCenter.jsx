import { useState } from 'react';
import { CalendarClock, Phone, BellRing, Play } from 'lucide-react';
import { api, isoFromLocal } from '../services/api';
import { Button, EmptyState, ErrorMessage, Field, Panel, SelectField, TextAreaField } from './common';

export default function ReminderCenter({ reminders, onChanged, phoneOnly = false }) {
  const [form, setForm] = useState({ title: '', message: '', scheduledAt: '', recurrence: 'none', recurrenceRule: '', reminderType: phoneOnly ? 'phone' : 'in_app' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const path = form.reminderType === 'phone' ? '/calls/schedule' : '/reminders';
      const { reminderType, ...payload } = form;
      await api(path, { method: 'POST', body: { ...payload, scheduledAt: isoFromLocal(form.scheduledAt) } });
      setForm({ title: '', message: '', scheduledAt: '', recurrence: 'none', recurrenceRule: '', reminderType: phoneOnly ? 'phone' : 'in_app' });
      await onChanged();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  async function runNow(reminder) {
    setError('');
    try {
      await api(`/reminders/${reminder._id}/run`, { method: 'POST' });
      await onChanged();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function cancel(reminder) {
    setError('');
    try {
      await api(`/reminders/${reminder._id}`, { method: 'PATCH', body: { status: 'cancelled' } });
      await onChanged();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  const visible = phoneOnly ? reminders.filter((reminder) => reminder.reminderType === 'phone') : reminders;

  return (
    <div className="grid gap-6 xl:grid-cols-[380px_1fr]">
      <Panel title={phoneOnly ? 'Schedule a phone call' : 'Create a reminder'} subtitle={phoneOnly ? 'Calls use your registered Indian mobile number and require consent.' : 'Get an in-app reminder at the exact scheduled time.'}>
        <form onSubmit={submit} className="space-y-4">
          <Field label="Title" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} required placeholder={phoneOnly ? 'Morning JavaScript practice' : 'Daily review'} />
          <TextAreaField label="Message (optional)" value={form.message} onChange={(event) => setForm({ ...form, message: event.target.value })} placeholder="Leave blank and JARVIS will generate a contextual message." />
          <Field label="Schedule for" type="datetime-local" value={form.scheduledAt} onChange={(event) => setForm({ ...form, scheduledAt: event.target.value })} required />
          <SelectField label="Repeat" value={form.recurrence} onChange={(event) => setForm({ ...form, recurrence: event.target.value })}>
            <option value="none">Once</option><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="custom">Custom rule</option>
          </SelectField>
          {form.recurrence === 'custom' && <Field label="Custom cron rule" value={form.recurrenceRule} onChange={(event) => setForm({ ...form, recurrenceRule: event.target.value })} required placeholder="0 9 * * *" hint="Use a standard five-part cron expression." />}
          {!phoneOnly && <SelectField label="Delivery" value={form.reminderType} onChange={(event) => setForm({ ...form, reminderType: event.target.value })}><option value="in_app">In-app notification</option><option value="phone">Phone call</option></SelectField>}
          <ErrorMessage error={error} />
          <Button type="submit" loading={loading} className="w-full">{phoneOnly ? <Phone className="h-4 w-4" /> : <BellRing className="h-4 w-4" />}{phoneOnly ? 'Schedule call' : 'Schedule reminder'}</Button>
        </form>
      </Panel>
      <Panel title={phoneOnly ? 'Phone reminder schedule' : 'Daily schedule'} subtitle="Recurring reminders are created after each successful scheduling cycle.">
        {visible.length === 0 ? <EmptyState icon={CalendarClock} title="Nothing scheduled" description="Create a reminder to see it here." /> : (
          <div className="space-y-3">
            {visible.map((reminder) => (
              <div key={reminder._id} className="rounded-xl border border-white/5 bg-black/20 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-medium text-slate-100">{reminder.title}</div>
                    <div className="mt-1 text-xs text-slate-500">{new Date(reminder.scheduledAt).toLocaleString('en-IN')} · {reminder.reminderType === 'phone' ? 'Phone call' : 'In-app'} · {reminder.recurrence}</div>
                  </div>
                  <span className={`rounded-full px-2 py-1 text-xs ${reminder.status === 'pending' ? 'bg-amber-500/10 text-amber-300' : reminder.status === 'sent' ? 'bg-emerald-500/10 text-emerald-300' : 'bg-white/5 text-slate-400'}`}>{reminder.status}</span>
                </div>
                {reminder.lastError && <p className="mt-3 text-xs text-rose-300">{reminder.lastError}</p>}
                <div className="mt-3 flex gap-2">
                  {reminder.status === 'pending' && <Button variant="ghost" className="px-2 py-1 text-xs" onClick={() => runNow(reminder)}><Play className="h-3 w-3" /> Run now</Button>}
                  {['pending', 'processing'].includes(reminder.status) && <Button variant="ghost" className="px-2 py-1 text-xs" onClick={() => cancel(reminder)}>Cancel</Button>}
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}
