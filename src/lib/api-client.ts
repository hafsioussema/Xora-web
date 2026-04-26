import axiosLib, { AxiosInstance } from 'axios';
import {
  API_SERVER_DOWN_EVENT,
  API_SERVER_UP_EVENT,
  AUTH_FORCE_LOGOUT_EVENT,
} from '@/constants/events';

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001') + '/api';

let serverDownNotified = false;

const emitForceLogout = () => {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(AUTH_FORCE_LOGOUT_EVENT));
};

const emitServerDown = () => {
  if (typeof window === 'undefined') return;
  if (serverDownNotified) return;
  serverDownNotified = true;
  window.dispatchEvent(new Event(API_SERVER_DOWN_EVENT));
};

const emitServerUp = () => {
  if (typeof window === 'undefined') return;
  if (!serverDownNotified) return;
  serverDownNotified = false;
  window.dispatchEvent(new Event(API_SERVER_UP_EVENT));
};

const apiClient: AxiosInstance = axiosLib.create({
  baseURL: API_BASE,
  timeout: 120000,
  headers: { 'Content-Type': 'application/json' },
});

apiClient.interceptors.response.use(
  (response) => {
    emitServerUp();
    return response;
  },
  (error) => {
    const status = Number(error?.response?.status || 0);
    const isCanceled = error?.code === 'ERR_CANCELED';

    if (!isCanceled && (!error?.response || status >= 500)) {
      emitServerDown();
    }

    if (status === 401) {
      emitForceLogout();
    }

    return Promise.reject(error);
  },
);

export { apiClient, API_BASE };
