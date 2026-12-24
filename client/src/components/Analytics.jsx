import { useEffect, useState } from 'react';
import { BarChart3, FileText, Target, Timer } from 'lucide-react';
import { api } from '../services/api';
import { Button, ErrorMessage, Panel, StatCard } from './common';

export default function Analytics() {
  const [period, setPeriod] = useState('week');
  const [overview, setOverview] = useState(null);
  const [report, setReport] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function load(nextPeriod = period) {
    setError('');
    try {
      const payload = await api('/analytics/overview', { query: { period: nextPeriod } });
      setOverview(payload.overview);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  useEffect(() => { load(period); }, [period]);

  async function dailyReport() {
    setLoading(true);
    setError('');
    try {
      const payload = await api('/analytics/daily-report', { method: 'POST' });
      setReport(payload.summary);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  const maxTotal = Math.max(1, ...(overview?.productivity || []).map((day) => day.total));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="font-display text-2xl font-bold text-white">Productivity analytics</h1><p className="mt-1 text-sm text-slate-500">Real task, study, interview, and call activity.</p></div>
        <div className="flex rounded-xl bg-black/30 p-1">{['week', 'month'].map((item) => <button key={item} onClick={() => setPeriod(item)} className={`rounded-lg px-4 py-2 text-sm capitalize ${period === item ? 'bg-jarvis-cyan/15 text-jarvis-cyan' : 'text-slate-500'}`}>{item}</button>)}</div>
      </div>
      <ErrorMessage error={error} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Completed tasks" value={overview?.completedTasks} hint={`${overview?.pendingTasks || 0} pending · ${overview?.missedTasks || 0} missed`} icon={Target} />
        <StatCard label="Study time" value={`${overview?.studyHours || 0}h`} hint="Recorded learning duration" icon={Timer} delay={0.05} />
        <StatCard label="Interviews" value={overview?.interviewPractice} hint={`${overview?.averageInterviewScore || 0}% average score`} icon={BarChart3} delay={0.1} />
        <StatCard label="Calls completed" value={overview?.calls?.completed} hint={`${overview?.calls?.failed || 0} failed or unanswered`} icon={FileText} delay={0.15} />
      </div>
      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <Panel title="Activity rhythm" subtitle="Completed tasks and study minutes per day">
          <div className="flex h-64 items-end gap-2 overflow-x-auto pt-6">
            {(overview?.productivity || []).map((day) => (
              <div key={day.date} className="flex min-w-10 flex-1 flex-col items-center gap-2">
                <div className="flex h-44 w-full items-end justify-center gap-1">
                  <div className="w-3 rounded-t bg-jarvis-cyan/70" style={{ height: `${Math.max(4, (day.completed / maxTotal) * 100)}%` }} title={`${day.completed} completed`} />
                  <div className="w-3 rounded-t bg-blue-500/50" style={{ height: `${Math.max(4, (day.studyMinutes / 60 / maxTotal) * 100)}%` }} title={`${day.studyMinutes} study minutes`} />
                </div>
                <span className="text-[10px] text-slate-500">{new Date(`${day.date}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>
              </div>
            ))}
          </div>
          <div className="mt-4 flex gap-4 text-xs text-slate-500"><span className="flex items-center gap-2"><i className="h-2 w-2 rounded-full bg-jarvis-cyan" /> Completed</span><span className="flex items-center gap-2"><i className="h-2 w-2 rounded-full bg-blue-500" /> Study hours</span></div>
        </Panel>
        <Panel title="AI daily report" subtitle="Generate a summary from your real metrics.">
          <Button onClick={dailyReport} loading={loading} className="w-full"><FileText className="h-4 w-4" /> Generate today's summary</Button>
          {report ? <p className="mt-5 whitespace-pre-wrap text-sm leading-7 text-slate-300">{report}</p> : <p className="mt-5 text-sm leading-6 text-slate-500">JARVIS will highlight completed work, study time, pending priorities, and your next best step.</p>}
        </Panel>
      </div>
    </div>
  );
}
