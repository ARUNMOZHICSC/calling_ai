import { useState } from 'react';
import { Save, ShieldCheck } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Button, ErrorMessage, Field, Panel, SelectField } from './common';

export default function Settings() {
  const { user, updateUser } = useAuth();
  const [form, setForm] = useState({
    name: user?.name || '',
    phoneNumber: user?.phoneNumber || '',
    preferredLanguage: user?.preferredLanguage || 'en',
    timezone: user?.timezone || 'Asia/Kolkata',
    voiceLanguage: user?.voiceSettings?.language || 'en-US',
    callsEnabled: user?.notificationSettings?.callsEnabled ?? true,
    consentCalls: user?.consent?.calls ?? false,
    consentRecordings: user?.consent?.recordings ?? false,
    quietHoursStart: user?.notificationSettings?.quietHoursStart || '22:00',
    quietHoursEnd: user?.notificationSettings?.quietHoursEnd || '06:00',
    maxCallRetries: user?.notificationSettings?.maxCallRetries ?? 2
  });
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.type === 'checkbox' ? event.target.checked : event.target.value }));

  async function save(event) {
    event.preventDefault();
    setLoading(true);
    setError('');
    setMessage('');
    try {
      const payload = await api('/users/me', { method: 'PATCH', body: {
        name: form.name,
        phoneNumber: form.phoneNumber,
        preferredLanguage: form.preferredLanguage,
        timezone: form.timezone,
        voiceSettings: { language: form.voiceLanguage },
        notificationSettings: { callsEnabled: form.callsEnabled, quietHoursStart: form.quietHoursStart, quietHoursEnd: form.quietHoursEnd, maxCallRetries: Number(form.maxCallRetries) },
        consent: { calls: form.consentCalls, recordings: form.consentRecordings }
      } });
      updateUser(payload.user);
      setMessage('Settings saved.');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Panel title="Settings and consent" subtitle="Manage your profile, language, calling permissions, and quiet hours.">
      <form onSubmit={save} className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <Field label="Name" value={form.name} onChange={set('name')} required />
          <Field label="Registered mobile number" value={form.phoneNumber} onChange={set('phoneNumber')} required hint="Indian mobile numbers only." />
          <SelectField label="Assistant language" value={form.preferredLanguage} onChange={set('preferredLanguage')}><option value="en">English</option><option value="ta">Tamil</option></SelectField>
          <SelectField label="Voice language" value={form.voiceLanguage} onChange={set('voiceLanguage')}><option value="en-US">English (US)</option><option value="ta-IN">Tamil (India)</option></SelectField>
          <Field label="Timezone" value={form.timezone} onChange={set('timezone')} required />
        </div>
        <div className="space-y-4">
          <div className="rounded-xl border border-white/5 bg-black/20 p-4">
            <h3 className="font-medium text-white">Phone calls</h3>
            <label className="mt-3 flex items-center gap-3 text-sm text-slate-400"><input type="checkbox" className="accent-cyan-400" checked={form.callsEnabled} onChange={set('callsEnabled')} /> Enable scheduled calls</label>
            <label className="mt-3 flex items-start gap-3 text-sm text-slate-400"><input type="checkbox" className="mt-1 accent-cyan-400" checked={form.consentCalls} onChange={set('consentCalls')} /> I consent to outbound calls to my registered number</label>
            <label className="mt-3 flex items-start gap-3 text-sm text-slate-400"><input type="checkbox" className="mt-1 accent-cyan-400" checked={form.consentRecordings} onChange={set('consentRecordings')} /> Allow call recording URLs to be stored</label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Quiet hours start" type="time" value={form.quietHoursStart} onChange={set('quietHoursStart')} />
            <Field label="Quiet hours end" type="time" value={form.quietHoursEnd} onChange={set('quietHoursEnd')} />
          </div>
          <Field label="Maximum call retries" type="number" min="0" max="5" value={form.maxCallRetries} onChange={set('maxCallRetries')} />
        </div>
        <div className="lg:col-span-2"><ErrorMessage error={error} />{message && <div className="mb-4 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-sm text-emerald-300">{message}</div>}<Button type="submit" loading={loading}><Save className="h-4 w-4" /> Save settings</Button></div>
      </form>
      <div className="mt-6 flex items-center gap-2 border-t border-white/5 pt-5 text-xs text-slate-500"><ShieldCheck className="h-4 w-4" /> Calls remain disabled until both consent and notifications are enabled.</div>
    </Panel>
  );
}
