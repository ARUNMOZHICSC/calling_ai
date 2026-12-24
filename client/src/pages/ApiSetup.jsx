import { useState } from 'react';
import { Bot } from 'lucide-react';
import { setApiBaseUrl } from '../services/api';
import { Button, ErrorMessage, Field } from '../components/common';

export default function ApiSetup() {
  const [value, setValue] = useState('');
  const [error, setError] = useState('');

  function submit(event) {
    event.preventDefault();
    setError('');
    try {
      setApiBaseUrl(value);
      window.location.reload();
    } catch (setupError) {
      setError(setupError.message);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-jarvis-black p-5">
      <div className="glass-panel w-full max-w-md p-8">
        <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-jarvis-cyan/15 text-jarvis-cyan"><Bot className="h-7 w-7" /></div>
        <h1 className="font-display text-2xl font-bold text-white">Connect JARVIS to your API</h1>
        <p className="mt-2 text-sm leading-6 text-slate-400">Enter the HTTPS URL of your JARVIS backend, including <code>/api</code>. This is required for login, tasks, and AI features.</p>
        <form onSubmit={submit} className="mt-6 space-y-4">
          <Field label="API URL" type="url" value={value} onChange={(event) => setValue(event.target.value)} placeholder="https://your-api.onrender.com/api" required />
          <ErrorMessage error={error} />
          <Button type="submit" className="w-full">Save and continue</Button>
        </form>
        <p className="mt-5 text-xs leading-5 text-slate-600">The URL is stored only in this browser. No API keys or passwords are collected here.</p>
      </div>
    </div>
  );
}
