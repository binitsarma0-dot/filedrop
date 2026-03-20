'use client';
import { io } from 'socket.io-client';

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:3001';

let socket = null;

export function getSocket() {
  if (!socket) {
    socket = io(BACKEND_URL, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    socket.on('connect', () => console.log('[socket] connected', socket.id));
    socket.on('disconnect', () => console.log('[socket] disconnected'));
    socket.on('connect_error', (e) => console.error('[socket] error', e.message));
  }
  return socket;
}

export { BACKEND_URL };
