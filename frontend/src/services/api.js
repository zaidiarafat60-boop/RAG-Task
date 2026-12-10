import axios from 'axios';

const api = axios.create({
  baseURL: 'http://localhost:5000/api',
});

// Har request ke header mein JWT Token attach karein
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('rag_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default api;