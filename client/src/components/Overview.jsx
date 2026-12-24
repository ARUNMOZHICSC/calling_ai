import { ArrowRight, CheckCircle2, Clock3, ListTodo, PhoneCall, Sparkles } from 'lucide-react';
import { StatCard, Panel, Button, EmptyState } from './common';

export default function Overview({ user, data, onNavigate }) {
  const pending = data.tasks.filter((task) => task.status !== 'completed');
  const nextCall = data.reminders
    .filter((reminder) => reminder.reminderType === 'phone' && reminder.status === 'pending')
    .sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt))[0];
  const upcoming = data.reminders.filter((reminder) => reminder.status === 'pending').sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt)).slice(0, 4);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm text-jarvis-cyan"><Sparkles className="h-4 w-4" /> YOUR PERSONAL COMMAND CENTER</div>
          <h1 className="font-display text-3xl font-bold text-white sm:text-4xl">Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'}, {user?.name?.split(' ')[0]}.</h1>
          <p className="mt-2 text-slate-400">Here is what is happening across your day.</p>
        </div>
        <Button onClick={() => onNavigate('assistant')}>Ask JARVIS <ArrowRight className="h-4 w-4" /></Button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Tasks today" value={data.tasks.filter((task) => task.dueDate && new Date(task.dueDate).toDateString() === new Date().toDateString()).length} hint={`${pending.length} pending overall`} icon={ListTodo} />
        <StatCard label="Completed" value={data.tasks.filter((task) => task.status === 'completed').length} hint="Keep the momentum going" icon={CheckCircle2} delay={0.05} />
        <StatCard label="Pending" value={pending.length} hint="Tasks waiting for you" icon={Clock3} delay={0.1} />
        <StatCard label="Next phone call" value={nextCall ? new Date(nextCall.scheduledAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '—'} hint={nextCall ? nextCall.title : 'No call scheduled'} icon={PhoneCall} delay={0.15} />
      </div>
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <Panel title="Upcoming schedule" subtitle="Your next reminders and phone calls" action={<Button variant="ghost" onClick={() => onNavigate('schedule')}>View schedule <ArrowRight className="h-4 w-4" /></Button>}>
          {upcoming.length === 0 ? <EmptyState icon={Clock3} title="Your schedule is clear" description="Add a reminder or ask JARVIS to plan your day." /> : <div className="space-y-3">{upcoming.map((reminder) => <button key={reminder._id} onClick={() => onNavigate(reminder.reminderType === 'phone' ? 'calls' : 'schedule')} className="flex w-full items-center gap-4 rounded-xl border border-white/5 bg-black/20 p-4 text-left transition hover:border-jarvis-cyan/20"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-jarvis-cyan/10 text-jarvis-cyan">{reminder.reminderType === 'phone' ? <PhoneCall className="h-5 w-5" /> : <Clock3 className="h-5 w-5" />}</div><div className="min-w-0"><div className="truncate font-medium text-slate-100">{reminder.title}</div><div className="mt-1 text-xs text-slate-500">{new Date(reminder.scheduledAt).toLocaleString('en-IN')} · {reminder.reminderType === 'phone' ? 'Phone call' : 'In-app'}</div></div></button>)}</div>}
        </Panel>
        <Panel title="Quick actions" subtitle="Jump back into your workflow">
          <div className="grid gap-3">
            <Button variant="secondary" onClick={() => onNavigate('tasks')} className="justify-start"><ListTodo className="h-4 w-4" /> Manage tasks</Button>
            <Button variant="secondary" onClick={() => onNavigate('study')} className="justify-start"><Sparkles className="h-4 w-4" /> Continue studying</Button>
            <Button variant="secondary" onClick={() => onNavigate('analytics')} className="justify-start"><CheckCircle2 className="h-4 w-4" /> View productivity</Button>
          </div>
          <div className="mt-6 rounded-xl border border-jarvis-cyan/10 bg-jarvis-cyan/5 p-4"><p className="text-sm leading-6 text-slate-300">“JARVIS, prepare my daily schedule and tell me what is pending.”</p><button onClick={() => onNavigate('assistant')} className="mt-3 text-xs font-medium text-jarvis-cyan">Try this in AI Assistant →</button></div>
        </Panel>
      </div>
      <Panel title="Recent conversations" subtitle="Your latest exchanges with JARVIS">
        {data.conversations.length === 0 ? <EmptyState icon={Sparkles} title="No conversations yet" description="Start a conversation with your AI assistant." /> : <div className="grid gap-3 md:grid-cols-2">{data.conversations.slice(0, 4).map((conversation) => <div key={conversation._id} className="rounded-xl bg-black/20 p-4"><p className="line-clamp-2 text-sm text-slate-300">{conversation.userMessage}</p><p className="mt-2 line-clamp-2 text-xs text-slate-500">{conversation.assistantResponse}</p><div className="mt-3 text-xs text-slate-600">{new Date(conversation.createdAt).toLocaleString('en-IN')}</div></div>)}</div>}
      </Panel>
    </div>
  );
}
