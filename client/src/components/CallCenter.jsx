import { useState } from 'react';
import { PhoneCall, RefreshCw } from 'lucide-react';
import { api } from '../services/api';
import { Button, EmptyState, ErrorMessage, Panel } from './common';

export default function CallCenter({ calls, onChanged }) {
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState('');

  async function refresh(call) {
    setRefreshing(call._id);
    setError('');
    try {
      await api(`/calls/${call._id}/refresh`, { method: 'POST' });
      await onChanged();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setRefreshing('');
    }
  }

  return (
    <div className="space-y-6">
      <ErrorMessage error={error} />
      <Panel title="Call history" subtitle="A call is complete only when Exotel confirms its final status.">
        {calls.length === 0 ? <EmptyState icon={PhoneCall} title="No calls yet" description="Schedule a phone reminder and its provider status will appear here." /> : (
          <div className="space-y-3">
            {calls.map((call) => (
              <div key={call._id} className="rounded-xl border border-white/5 bg-black/20 p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="font-medium text-slate-100">{call.phoneNumber}</div>
                    <div className="mt-1 text-xs text-slate-500">{new Date(call.createdAt).toLocaleString('en-IN')} · {call.callDuration || 0}s</div>
                    {call.callSid && <div className="mt-1 font-mono text-xs text-slate-600">{call.callSid}</div>}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`rounded-full px-3 py-1 text-xs ${call.callStatus === 'completed' ? 'bg-emerald-500/10 text-emerald-300' : ['failed', 'busy', 'no-answer'].includes(call.callStatus) ? 'bg-rose-500/10 text-rose-300' : 'bg-amber-500/10 text-amber-300'}`}>{call.callStatus}</span>
                    {call.callSid && <Button variant="ghost" className="px-2 py-1" loading={refreshing === call._id} onClick={() => refresh(call)}><RefreshCw className="h-4 w-4" /> Refresh</Button>}
                  </div>
                </div>
                {call.providerError && <p className="mt-3 text-xs text-rose-300">{call.providerError}</p>}
                {call.transcript?.length > 0 && <details className="mt-3 text-xs text-slate-500"><summary className="cursor-pointer">Transcript</summary><div className="mt-2 space-y-1">{call.transcript.map((line, index) => <p key={index}>{line}</p>)}</div></details>}
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}
