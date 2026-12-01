// OpenAI settings. The API key is only ever read on the backend.
export const aiConfig = {
  get apiKey() { return process.env.OPENAI_API_KEY || ''; },
  get enabled() { return Boolean(this.apiKey); },
  get model() { return process.env.OPENAI_MODEL || 'gpt-4o-mini'; },
  get baseUrl() { return (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, ''); },
};
