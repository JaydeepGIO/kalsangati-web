import client from './client';

// Activities
export const fetchActivities = async () => {
  const response = await client.get('/api/activities');
  return response.data;
};

export const createActivity = async (data) => {
  const response = await client.post('/api/activities', data);
  return response.data;
};

export const updateActivity = async ({ id, ...data }) => {
  const response = await client.put(`/api/activities/${id}`, data);
  return response.data;
};

export const deleteActivity = async (id) => {
  const response = await client.delete(`/api/activities/${id}`);
  return response.data;
};

// Niyam
export const fetchNiyams = async () => {
  const response = await client.get('/api/niyam');
  return response.data;
};

export const createNiyam = async (data) => {
  const response = await client.post('/api/niyam', data);
  return response.data;
};

export const activateNiyam = async (id) => {
  const response = await client.put(`/api/niyam/${id}/activate`);
  return response.data;
};

export const fetchNiyamBlocks = async (niyamId) => {
  const response = await client.get(`/api/niyam/${niyamId}/blocks`);
  return response.data;
};

export const createNiyamBlock = async ({ niyamId, ...data }) => {
  const response = await client.post(`/api/niyam/${niyamId}/blocks`, data);
  return response.data;
};

export const deleteNiyamBlock = async ({ niyamId, blockId }) => {
  // Backend has DELETE /api/niyam/blocks/{block_id}
  const response = await client.delete(`/api/niyam/blocks/${blockId}`);
  return response.data;
};

// Sessions
export const fetchSessions = async (params) => {
  const response = await client.get('/api/sessions', { params });
  return response.data;
};

export const createSession = async (data) => {
  const response = await client.post('/api/sessions', data);
  return response.data;
};

export const deleteSession = async (id) => {
  const response = await client.delete(`/api/sessions/${id}`);
  return response.data;
};

export const importCSV = async (file) => {
  const formData = new FormData();
  formData.append('file', file);
  const response = await client.post('/api/sessions/import-csv', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

// Analytics
export const fetchWeekAnalytics = async (date) => {
  const response = await client.get('/api/analytics/week', { params: { date } });
  return response.data;
};

export const fetchTodayAnalytics = async () => {
  const response = await client.get('/api/analytics/today');
  return response.data;
};

export const fetchStreaks = async () => {
  const response = await client.get('/api/analytics/streaks');
  return response.data;
};

// Labels
export const fetchLabels = async () => {
  const response = await client.get('/api/labels');
  return response.data;
};

export const updateLabel = async ({ id, ...data }) => {
  const response = await client.put(`/api/labels/${id}`, data);
  return response.data;
};

export const deleteLabel = async (id) => {
  const response = await client.delete(`/api/labels/${id}`);
  return response.data;
};
