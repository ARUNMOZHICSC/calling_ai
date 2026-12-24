const id = { type: 'string', description: 'MongoDB resource ID.' };
const taskFields = {
  title: { type: 'string', description: 'Task title.' },
  description: { type: 'string', description: 'Optional task details.' },
  category: { type: 'string', enum: ['coding', 'study', 'college', 'interview', 'personal', 'projects', 'other'] },
  priority: { type: 'string', enum: ['low', 'medium', 'high'] },
  dueDate: { type: 'string', format: 'date-time', description: 'ISO date and time.' },
  recurringRule: { type: 'string', enum: ['none', 'daily', 'weekly', 'monthly'] }
};
const reminderFields = {
  title: { type: 'string' },
  message: { type: 'string', description: 'Optional message spoken during a phone reminder.' },
  scheduledAt: { type: 'string', format: 'date-time' },
  recurrence: { type: 'string', enum: ['none', 'daily', 'weekly', 'monthly', 'custom'] },
  recurrenceRule: { type: 'string', description: 'Optional custom recurrence rule.' },
  reminderType: { type: 'string', enum: ['in_app', 'phone'] },
  taskId: { ...id, description: 'Optional task to link.' }
};

const phoneReminderFields = Object.fromEntries(Object.entries(reminderFields).filter(([key]) => key !== 'reminderType'));

function tool(name, description, properties, required = []) {
  return {
    type: 'function',
    function: {
      name,
      description,
      parameters: { type: 'object', properties, required, additionalProperties: false }
    }
  };
}

export const toolDefinitions = [
  tool('add_task', 'Add a task to the authenticated user. Never supply a user ID.', taskFields, ['title']),
  tool('update_task', 'Update an existing task owned by the authenticated user.', { taskId: id, ...taskFields }, ['taskId']),
  tool('delete_task', 'Request deletion of a task. The server will ask the user for explicit confirmation before deleting it.', { taskId: id }, ['taskId']),
  tool('complete_task', 'Mark a task as completed.', { taskId: id }, ['taskId']),
  tool('get_today_tasks', 'List tasks due today in the user timezone.', {}),
  tool('get_pending_tasks', 'List pending tasks, optionally including only overdue tasks.', { overdue: { type: 'boolean' } }),
  tool('create_reminder', 'Create an in-app or phone reminder.', reminderFields, ['title', 'scheduledAt']),
  tool('update_reminder', 'Update a reminder owned by the authenticated user.', { reminderId: id, ...reminderFields, status: { type: 'string', enum: ['pending', 'cancelled'] } }, ['reminderId']),
  tool('schedule_phone_call', 'Schedule a real outbound phone call to the registered mobile number. Scheduling does not mean the call was answered.', phoneReminderFields, ['title', 'scheduledAt']),
  tool('get_call_history', 'Get the authenticated user call history and provider status.', { limit: { type: 'number', minimum: 1, maximum: 50 } }),
  tool('save_study_progress', 'Save learning progress for a subject and topic.', {
    subject: { type: 'string' }, topic: { type: 'string' }, completedLessons: { type: 'array', items: { type: 'string' } },
    studyDuration: { type: 'number', description: 'Minutes studied.' }, performance: { type: 'number', minimum: 0, maximum: 100 },
    weakTopics: { type: 'array', items: { type: 'string' } }
  }, ['subject', 'topic']),
  tool('generate_study_plan', 'Generate and save a personalized multi-day study plan.', { subject: { type: 'string' }, days: { type: 'number', minimum: 1, maximum: 30 } }, ['subject']),
  tool('create_quiz', 'Generate a multiple-choice quiz and save it to AI memory.', { subject: { type: 'string' }, topic: { type: 'string' }, count: { type: 'number', minimum: 1, maximum: 10 }, difficulty: { type: 'string', enum: ['easy', 'medium', 'hard'] } }, ['subject', 'topic']),
  tool('evaluate_answer', 'Evaluate a learner answer and save feedback and progress.', {
    subject: { type: 'string' }, topic: { type: 'string' }, question: { type: 'string' }, answer: { type: 'string' }, expectedAnswer: { type: 'string' }
  }, ['subject', 'topic', 'question', 'answer']),
  tool('generate_daily_report', 'Generate an AI daily productivity report from real account data.', {})
];
