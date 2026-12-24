import { Server } from 'socket.io';
import { verifySocketToken } from '../middleware/auth.js';
import { config } from '../config/index.js';

let io;

export function initializeRealtime(server) {
  io = new Server(server, {
    cors: { origin: [config.clientUrl, 'https://localhost', 'http://localhost'], credentials: true }
  });
  io.use((socket, next) => {
    try {
      socket.userId = verifySocketToken(socket.handshake.auth?.token);
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });
  io.on('connection', (socket) => {
    socket.join(`user:${socket.userId}`);
  });
  return io;
}

export function emitToUser(userId, event, payload) {
  if (io) io.to(`user:${String(userId)}`).emit(event, payload);
}
