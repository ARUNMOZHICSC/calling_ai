import { motion } from 'framer-motion';
import {
  LayoutDashboard, MessageSquareText, ListTodo, CalendarClock, PhoneCall,
  GraduationCap, Mic2, ChartNoAxesColumnIncreasing, BrainCircuit, Settings, LogOut, Bot
} from 'lucide-react';

const navigation = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'assistant', label: 'AI Assistant', icon: MessageSquareText },
  { id: 'tasks', label: 'My Tasks', icon: ListTodo },
  { id: 'schedule', label: 'Daily Schedule', icon: CalendarClock },
  { id: 'calls', label: 'Phone Reminders', icon: PhoneCall },
  { id: 'study', label: 'Study Assistant', icon: GraduationCap },
  { id: 'interviews', label: 'Interviews', icon: Mic2 },
  { id: 'voice', label: 'Voice Assistant', icon: Mic2 },
  { id: 'analytics', label: 'Analytics', icon: ChartNoAxesColumnIncreasing },
  { id: 'memory', label: 'AI Memory', icon: BrainCircuit },
  { id: 'settings', label: 'Settings', icon: Settings }
];

export default function DashboardLayout({ active, onNavigate, user, onLogout, children, aiOnline }) {
  return (
    <div className="min-h-screen bg-jarvis-black text-slate-100">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-40 top-0 h-96 w-96 rounded-full bg-cyan-500/10 blur-3xl" />
        <div className="absolute -right-40 bottom-0 h-96 w-96 rounded-full bg-blue-600/10 blur-3xl" />
      </div>
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col border-r border-white/5 bg-jarvis-navy/80 backdrop-blur-xl lg:flex">
        <div className="flex items-center gap-3 px-6 py-7">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-jarvis-cyan/15 text-jarvis-cyan shadow-glow">
            <Bot className="h-6 w-6" />
          </div>
          <div>
            <div className="font-display text-xl font-bold tracking-wide text-white">JARVIS</div>
            <div className="text-xs text-slate-500">AI PERSONAL ASSISTANT</div>
          </div>
        </div>
        <nav className="mt-4 flex-1 space-y-1 overflow-y-auto px-3">
          {navigation.map((item) => (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm transition ${active === item.id ? 'bg-jarvis-cyan/15 text-jarvis-cyan' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </button>
          ))}
        </nav>
        <div className="border-t border-white/5 p-4">
          <div className="mb-3 flex items-center gap-3 px-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-cyan-400 to-blue-600 font-display font-bold text-black">
              {user?.name?.charAt(0) || 'J'}
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-medium text-white">{user?.name}</div>
              <div className="truncate text-xs text-slate-500">{user?.email}</div>
            </div>
          </div>
          <button onClick={onLogout} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-slate-500 hover:bg-white/5 hover:text-white">
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      </aside>
      <div className="relative z-10 lg:pl-64">
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-white/5 bg-jarvis-black/70 px-5 py-4 backdrop-blur-xl sm:px-8">
          <div className="lg:hidden">
            <div className="font-display text-lg font-bold text-white">JARVIS</div>
          </div>
          <div className="hidden items-center gap-2 text-sm text-slate-400 lg:flex">
            <span className={`h-2 w-2 rounded-full ${aiOnline ? 'bg-emerald-400' : 'bg-amber-400'}`} />
            {aiOnline ? 'AI online' : 'AI configuration required'}
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <div className="text-sm text-slate-300">{new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</div>
              <div className="text-xs text-slate-500">{user?.timezone || 'Asia/Kolkata'}</div>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-jarvis-cyan/15 font-display font-bold text-jarvis-cyan lg:hidden">
              {user?.name?.charAt(0) || 'J'}
            </div>
          </div>
        </header>
        <div className="border-b border-white/5 px-5 py-3 lg:hidden">
          <div className="flex gap-2 overflow-x-auto pb-1">
            {navigation.map((item) => (
              <button key={item.id} onClick={() => onNavigate(item.id)} className={`whitespace-nowrap rounded-lg px-3 py-2 text-xs ${active === item.id ? 'bg-jarvis-cyan/15 text-jarvis-cyan' : 'text-slate-400'}`}>
                {item.label}
              </button>
            ))}
          </div>
        </div>
        <main className="mx-auto max-w-[1500px] p-5 sm:p-8">
          <motion.div key={active} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
            {children}
          </motion.div>
        </main>
      </div>
    </div>
  );
}
