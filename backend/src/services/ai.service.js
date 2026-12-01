import { aiConfig } from '../config/ai.config.js';
import { HttpError } from '../utils/http.js';

export async function chatCompletion(messages) {
  if (!aiConfig.enabled) throw new HttpError(503, 'The AI service is not connected. Add OPENAI_API_KEY to backend/.env to enable AI assistance.', 'AI_UNAVAILABLE');
  let res;
  try {
    res = await fetch(`${aiConfig.baseUrl}/chat/completions`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${aiConfig.apiKey}` }, body: JSON.stringify({ model: aiConfig.model, messages, temperature: 0.3 }) });
  } catch { throw new HttpError(502, 'Could not reach the AI provider', 'AI_ERROR'); }
  if (!res.ok) throw new HttpError(502, `The AI provider returned an error (${res.status}). Check your OPENAI_API_KEY and quota.`, 'AI_ERROR');
  const json = await res.json();
  const text = json.choices?.[0]?.message?.content;
  if (!text) throw new HttpError(502, 'The AI provider returned an empty response', 'AI_ERROR');
  return text;
}

const RULES = `You are BusinessMind AI, a business operations assistant. Use ONLY the JSON context provided; it was computed from the organization's real database records and is limited to what this user may see. Never invent tasks, people, numbers or dates. If the context lacks the information, say so. Do not change or promise changes to assignments, deadlines or statuses; you only advise. Never recommend hiring, firing, promotion or other employment decisions. Base development comments on documented work, not personality judgments. Be concise and practical.`;
export const systemPrompt = (role, context) => `${RULES}\nThe user's role: ${role}.\nContext JSON:\n${JSON.stringify(context)}`;
