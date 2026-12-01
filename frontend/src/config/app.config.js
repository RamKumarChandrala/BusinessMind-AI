// Single place for frontend settings. Change the API URL in frontend/.env (VITE_API_BASE_URL).
export const appConfig = {
  name: 'BusinessMind AI',
  motto: 'Empowering Teams. Transforming Business Progress.',
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').replace(/\/$/, ''),
};
