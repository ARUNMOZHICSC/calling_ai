import { useCallback, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from '../context/AuthContext';
import { api, getAuthToken } from '../services/api';
import DashboardLayout from '../layouts/DashboardLayout';
import Overview from '../components/Overview';
import AIChat from '../components/AIChat';
import TaskManager from '../components/TaskManager';
import ReminderCenter from '../components/ReminderCenter';
import CallCenter from '../components/CallCenter';
import StudyCenter from '../components/StudyCenter';
import InterviewCenter from '../components/InterviewCenter';
import VoiceConsole from '../components/VoiceConsole';
import Analytics from '../components/Analytics';
import MemoryCenter from '../components/MemoryCenter';
import Settings from '../components/Settings';
import { ErrorMessage } from '../components/common';

const emptyData = { tasks: [], reminders: [], calls: [], memories: [], conversations: [] };

export default function Dashboard() {
  const { user, logout } = useAuth();
  const [active, setActive] = useState('overview');
  const [data, setData] = useState(emptyData);
  const [aiOnline, setAiOnline] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [tasks, reminders, calls, memories, conversations, health] = await Promise.all([
        api('/tasks'), api('/reminders'), api('/calls'), api('/memory'), api('/agent/conversations'), api('/health')
      ]);
      setData({ tasks: tasks.tasks, reminders: reminders.reminders, calls: calls.calls, memories: memories.memories, conversations: conversations.conversations });
      setAiOnline(Boolean(health.aiConfigured));
      setError('');
    } catch (requestError) {
      setError(requestError.message);
    }
  }, []);

  useEffect(() => {
    load();
    const socket = io({ auth: { token: getAuthToken() } });
    const refresh = () => load();
    ['jarvis:task-created', 'jarvis:task-updated', 'jarvis:task-completed', 'jarvis:task-deleted', 'jarvis:call-started', 'jarvis:call-updated', 'jarvis:call-failed', 'jarvis:call-response', 'jarvis:reminder'].forEach((event) => socket.on(event, refresh));
    return () => { socket.disconnect(); };
  }, [load]);

  function renderSection() {
    switch (active) {
      case 'assistant': return <AIChat />;
      case 'tasks': return <TaskManager tasks={data.tasks} onChanged={load} />;
      case 'schedule': return <ReminderCenter reminders={data.reminders} onChanged={load} />;
      case 'calls': return <div className="space-y-6"><ReminderCenter reminders={data.reminders} onChanged={load} phoneOnly /><CallCenter calls={data.calls} onChanged={load} /></div>;
      case 'study': return <StudyCenter onChanged={load} />;
      case 'interviews': return <InterviewCenter onChanged={load} />;
      case 'voice': return <VoiceConsole />;
      case 'analytics': return <Analytics />;
      case 'memory': return <MemoryCenter memories={data.memories} onChanged={load} />;
      case 'settings': return <Settings />;
      default: return <Overview user={user} data={data} onNavigate={setActive} />;
    }
  }

  return (
    <DashboardLayout active={active} onNavigate={setActive} user={user} onLogout={logout} aiOnline={aiOnline}>
      <ErrorMessage error={error} />
      <div className="mt-4">{renderSection()}</div>
    </DashboardLayout>
  );
}
