import { useState } from 'react';
import { motion } from 'framer-motion';
import { Bot, ArrowRight, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button, ErrorMessage, Field } from '../components/common';

export default function Login() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', phoneNumber: '', password: '', consentCalls: false });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.type === 'checkbox' ? event.target.checked : event.target.value }));

  async function submit(event) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') await login({ email: form.email, password: form.password });
      else await register(form);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-jarvis-black p-5">
      <div className="absolute left-1/4 top-0 h-96 w-96 rounded-full bg-cyan-500/10 blur-3xl" />
      <div className="absolute bottom-0 right-1/4 h-96 w-96 rounded-full bg-blue-600/10 blur-3xl" />
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="glass-panel relative w-full max-w-md p-8">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-jarvis-cyan/15 text-jarvis-cyan shadow-glow"><Bot className="h-8 w-8" /></div>
          <h1 className="font-display text-3xl font-bold text-white">JARVIS</h1>
          <p className="mt-2 text-sm text-slate-400">Your personal AI secretary, study partner, and reminder system.</p>
        </div>
        <div className="mb-6 grid grid-cols-2 rounded-xl bg-black/30 p-1">
          {['login', 'register'].map((item) => (
            <button key={item} onClick={() => { setMode(item); setError(''); }} className={`rounded-lg px-4 py-2 text-sm capitalize transition ${mode === item ? 'bg-jarvis-cyan/15 text-jarvis-cyan' : 'text-slate-500'}`}>
              {item === 'login' ? 'Sign in' : 'Create account'}
            </button>
          ))}
        </div>
        <form onSubmit={submit} className="space-y-4">
          {mode === 'register' && <Field label="Full name" value={form.name} onChange={update('name')} required placeholder="Your name" />}
          <Field label="Email" type="email" value={form.email} onChange={update('email')} required placeholder="you@example.com" />
          {mode === 'register' && <Field label="Indian mobile number" value={form.phoneNumber} onChange={update('phoneNumber')} required placeholder="9876543210" hint="Used only for your opted-in phone reminders." />}
          <Field label="Password" type="password" value={form.password} onChange={update('password')} required minLength={8} placeholder="At least 8 characters" />
          {mode === 'register' && (
            <label className="flex items-start gap-3 rounded-xl border border-white/10 bg-black/20 p-3 text-sm text-slate-400">
              <input type="checkbox" checked={form.consentCalls} onChange={update('consentCalls')} className="mt-1 accent-cyan-400" />
              <span>I consent to JARVIS making outbound phone calls to my registered number. I can change this in Settings.</span>
            </label>
          )}
          <ErrorMessage error={error} />
          <Button type="submit" loading={loading} className="w-full">
            {mode === 'login' ? 'Open dashboard' : 'Create my account'} <ArrowRight className="h-4 w-4" />
          </Button>
        </form>
        <div className="mt-6 flex items-center justify-center gap-2 text-xs text-slate-600"><ShieldCheck className="h-4 w-4" /> Passwords are hashed and API keys stay on the server.</div>
      </motion.div>
    </div>
  );
}
