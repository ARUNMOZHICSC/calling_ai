import { config, mistralConfigured, requireValue } from '../config/index.js';
import { httpError } from '../utils/httpError.js';

export async function mistralChat({ messages, tools, toolChoice = 'auto', temperature = 0.4 }) {
  const apiKey = requireValue(config.mistral.apiKey, 'MISTRAL_API_KEY is not configured. Add it to the server .env file to use JARVIS AI.');
  let response;
  try {
    response = await fetch(`${config.mistral.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: config.mistral.model,
        messages,
        tools,
        tool_choice: tools ? toolChoice : undefined,
        temperature
      })
    });
  } catch {
    throw httpError(502, 'Could not reach Mistral AI. Check the API key, network, and MISTRAL_BASE_URL.');
  }
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw httpError(502, 'Mistral AI request failed.', {
      providerStatus: response.status,
      providerMessage: payload?.message || payload?.error?.message || 'Unknown provider error'
    });
  }
  return payload;
}

export async function generateText({ system, prompt, language = 'en' }) {
  const completion = await mistralChat({
    messages: [
      { role: 'system', content: `${system}\nRespond in ${language === 'ta' ? 'Tamil' : 'English'}.` },
      { role: 'user', content: prompt }
    ],
    temperature: 0.5
  });
  return completion.choices?.[0]?.message?.content || '';
}

export function extractJson(text) {
  const trimmed = String(text || '').trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : trimmed;
  try {
    return JSON.parse(candidate);
  } catch {
    const start = candidate.search(/[[{]/);
    const end = Math.max(candidate.lastIndexOf(']'), candidate.lastIndexOf('}'));
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(candidate.slice(start, end + 1));
      } catch {
        throw httpError(502, 'Mistral AI returned an invalid structured response.');
      }
    }
    throw httpError(502, 'Mistral AI returned an invalid structured response.');
  }
}

export async function generateJson({ system, prompt, language = 'en' }) {
  const text = await generateText({
    system: `${system}\nReturn only valid JSON. Do not use Markdown or add explanations outside the JSON.`,
    prompt,
    language
  });
  return extractJson(text);
}

export function aiStatus() {
  return { configured: mistralConfigured(), model: config.mistral.model };
}
