import Conversation from '../models/Conversation.js';
import User from '../models/User.js';
import { config } from '../config/index.js';
import { mistralChat } from '../services/mistral.js';
import { toolDefinitions } from '../tools/definitions.js';
import { executeTool } from '../tools/handlers.js';
import { httpError } from '../utils/httpError.js';
import { resolveDeletion } from '../services/confirmations.js';

function systemPrompt(user) {
  return `You are JARVIS, the user's personal AI assistant. The current date is ${new Date().toISOString()} and the user timezone is ${user.timezone}. Respond in ${user.preferredLanguage === 'ta' ? 'Tamil' : 'English'} unless the user requests another language.
You can use the provided tools to perform real actions in the user's account. Use tools instead of claiming that an action happened. Never ask for or invent user IDs, API keys, passwords, or other secrets. All resources are already scoped to the authenticated user.
Before deleting a task, ask for explicit confirmation. If a tool returns confirmationRequired, ask the user and wait. If a tool returns an error, explain it honestly and do not retry destructive actions automatically.
A scheduled phone call is only scheduled, not answered or completed. Never say a call succeeded until a provider status confirms it. Be concise, natural, and helpful for tasks, study, interviews, reminders, and productivity.`;
}

export async function runJarvisAgent({ userId, message, sessionId }) {
  const user = await User.findById(userId);
  if (!user) throw httpError(401, 'User account not found.');
  const confirmation = await resolveDeletion({ userId, sessionId, message });
  if (confirmation?.handled) {
    await Conversation.create({ user: userId, sessionId, userMessage: message, assistantResponse: confirmation.response, toolCalls: [] });
    return { response: confirmation.response, toolCalls: [], sessionId };
  }
  const history = await Conversation.find({ user: userId, sessionId })
    .sort({ createdAt: -1 })
    .limit(12)
    .lean();
  const messages = [
    { role: 'system', content: systemPrompt(user) },
    ...history.reverse().flatMap((item) => [
      { role: 'user', content: item.userMessage },
      { role: 'assistant', content: item.assistantResponse }
    ]),
    { role: 'user', content: message }
  ];
  const toolCalls = [];

  for (let step = 0; step < 5; step += 1) {
    const completion = await mistralChat({ messages, tools: toolDefinitions });
    const responseMessage = completion.choices?.[0]?.message;
    if (!responseMessage) throw httpError(502, 'Mistral AI returned an empty response.');
    messages.push(responseMessage);
    const calls = responseMessage.tool_calls || [];
    if (!calls.length) {
      const response = responseMessage.content || '';
      if (!response) throw httpError(502, 'Mistral AI returned an empty response.');
      await Conversation.create({
        user: userId,
        sessionId,
        userMessage: message,
        assistantResponse: response,
        toolCalls
      });
      return { response, toolCalls, sessionId };
    }

    for (const call of calls) {
      const name = call.function?.name;
      let args = {};
      let result;
      try {
        const rawArguments = call.function?.arguments || '{}';
        args = typeof rawArguments === 'string' ? JSON.parse(rawArguments) : rawArguments;
        result = await executeTool(name, userId, args, { sessionId });
      } catch (error) {
        result = { error: error.message, details: error.details };
      }
      toolCalls.push({ id: call.id, name, args, result });
      messages.push({
        role: 'tool',
        tool_call_id: call.id,
        content: JSON.stringify(result)
      });
    }
  }
  throw httpError(502, 'The agent exceeded the maximum tool-call loop. Please try a more specific request.');
}

export function agentConfig() {
  return { model: config.mistral.model, maxToolSteps: 5 };
}
