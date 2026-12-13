import { io, Socket } from 'socket.io-client';

let socket: Socket | null = null;

function apiUrl() {
  const configured = process.env.NEXT_PUBLIC_API_URL;
  if (typeof window === 'undefined') return configured || 'http://localhost:3000';
  const url = new URL(configured || `${window.location.protocol}//${window.location.hostname}:3000`);
  if (['localhost', '127.0.0.1'].includes(url.hostname) && url.hostname !== window.location.hostname) {
    url.hostname = window.location.hostname;
  }
  return url.origin;
}

export function getSocket(): Socket {
  if (!socket) {
    socket = io(apiUrl(), {
      transports: ['websocket'],
      withCredentials: true,
      auth: typeof window !== 'undefined' && window.location.pathname === '/app' ? {
        ticket: new URLSearchParams(window.location.search).get('ticket'),
        token: new URLSearchParams(window.location.search).get('token'),
      } : {},
    });
  }
  return socket;
}

export const API = '/api/backend';
export const DRIVER_API = apiUrl();
