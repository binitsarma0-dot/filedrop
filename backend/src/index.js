import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import multer from 'multer';
import { nanoid } from 'nanoid';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const httpServer = createServer(app);

// ─── Config ───────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3001;
const MAX_FILE_SIZE = parseInt(process.env.MAX_FILE_SIZE_MB || '500') * 1024 * 1024;
const SESSION_TTL_MS = parseInt(process.env.SESSION_TTL_MIN || '30') * 60 * 1000;
const UPLOAD_DIR = path.join(__dirname, '../uploads');
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3000';

if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// ─── CORS ─────────────────────────────────────────────────────────────────────
const corsOptions = {
  origin: [FRONTEND_URL, /localhost:\d+/],
  methods: ['GET', 'POST', 'DELETE'],
  credentials: true,
};
app.use(cors(corsOptions));
app.use(express.json());

// ─── Socket.io (WebRTC Signaling) ─────────────────────────────────────────────
const io = new Server(httpServer, {
  cors: corsOptions,
  maxHttpBufferSize: 1e8, // 100MB for fallback binary transfer via socket
});

// ─── In-memory session store ──────────────────────────────────────────────────
// sessionId → { socketId, fileInfo, fallbackPath, password, expiresAt, used }
const sessions = new Map();

function cleanupSession(sessionId) {
  const session = sessions.get(sessionId);
  if (!session) return;
  if (session.fallbackPath && fs.existsSync(session.fallbackPath)) {
    fs.unlinkSync(session.fallbackPath);
  }
  sessions.delete(sessionId);
  console.log(`[cleanup] Session ${sessionId} removed`);
}

// Auto-expire sessions
setInterval(() => {
  const now = Date.now();
  for (const [id, session] of sessions.entries()) {
    if (now > session.expiresAt) cleanupSession(id);
  }
}, 60_000);

// ─── WebRTC Signaling via Socket.io ──────────────────────────────────────────
io.on('connection', (socket) => {
  console.log(`[socket] connected: ${socket.id}`);

  // Sender registers a session
  socket.on('register-session', ({ sessionId, fileInfo, password }) => {
    if (!sessions.has(sessionId)) {
      console.warn(`[socket] register-session: unknown session ${sessionId}`);
      return;
    }
    const session = sessions.get(sessionId);
    session.senderSocketId = socket.id;
    session.fileInfo = fileInfo;
    if (password) session.password = password;
    socket.join(sessionId);
    socket.emit('session-ready', { sessionId });
    console.log(`[socket] Sender registered for session ${sessionId}`);
  });

  // Receiver joins session room
  socket.on('join-session', ({ sessionId, password }) => {
    const session = sessions.get(sessionId);
    if (!session) {
      socket.emit('error', { message: 'Session not found or expired.' });
      return;
    }
    if (session.used) {
      socket.emit('error', { message: 'This link has already been used.' });
      return;
    }
    if (session.password && session.password !== password) {
      socket.emit('error', { message: 'Incorrect password.' });
      return;
    }

    socket.join(sessionId);
    session.receiverSocketId = socket.id;

    // Tell receiver about the file
    socket.emit('session-info', {
      fileInfo: session.fileInfo,
      hasFallback: !!session.fallbackPath,
    });

    // Notify sender that receiver connected
    if (session.senderSocketId) {
      io.to(session.senderSocketId).emit('receiver-connected', {
        receiverSocketId: socket.id,
      });
    }
    console.log(`[socket] Receiver ${socket.id} joined session ${sessionId}`);
  });

  // ── WebRTC signaling relay ──
  socket.on('webrtc-offer', ({ sessionId, offer }) => {
    const session = sessions.get(sessionId);
    if (!session) return;
    io.to(session.receiverSocketId).emit('webrtc-offer', { offer });
  });

  socket.on('webrtc-answer', ({ sessionId, answer }) => {
    const session = sessions.get(sessionId);
    if (!session) return;
    io.to(session.senderSocketId).emit('webrtc-answer', { answer });
  });

  socket.on('webrtc-ice-candidate', ({ sessionId, candidate, target }) => {
    const session = sessions.get(sessionId);
    if (!session) return;
    const targetSocketId =
      target === 'receiver' ? session.receiverSocketId : session.senderSocketId;
    if (targetSocketId) {
      io.to(targetSocketId).emit('webrtc-ice-candidate', { candidate });
    }
  });

  // Sender reports transfer complete → invalidate session
  socket.on('transfer-complete', ({ sessionId }) => {
    const session = sessions.get(sessionId);
    if (session) {
      session.used = true;
      io.to(sessionId).emit('transfer-complete');
      setTimeout(() => cleanupSession(sessionId), 5000);
    }
  });

  // Fallback: sender sends file chunks via socket (if WebRTC unavailable)
  socket.on('fallback-chunk', ({ sessionId, chunk, chunkIndex, totalChunks }) => {
    const session = sessions.get(sessionId);
    if (!session) return;
    io.to(session.receiverSocketId).emit('fallback-chunk', {
      chunk,
      chunkIndex,
      totalChunks,
    });
  });

  socket.on('disconnect', () => {
    console.log(`[socket] disconnected: ${socket.id}`);
    // Notify peers in shared sessions
    for (const [sessionId, session] of sessions.entries()) {
      if (session.senderSocketId === socket.id) {
        io.to(sessionId).emit('sender-disconnected');
      } else if (session.receiverSocketId === socket.id) {
        io.to(sessionId).emit('receiver-disconnected');
      }
    }
  });
});

// ─── REST API ─────────────────────────────────────────────────────────────────

// Create a session (before upload, to get sessionId)
app.post('/api/sessions', (req, res) => {
  const sessionId = nanoid(12);
  sessions.set(sessionId, {
    senderSocketId: null,
    receiverSocketId: null,
    fileInfo: null,
    fallbackPath: null,
    password: req.body?.password || null,
    expiresAt: Date.now() + SESSION_TTL_MS,
    used: false,
  });
  res.json({ sessionId });
});

// Get session info (for receiver page)
app.get('/api/sessions/:sessionId', (req, res) => {
  const session = sessions.get(req.params.sessionId);
  if (!session) return res.status(404).json({ error: 'Session not found or expired.' });
  if (session.used) return res.status(410).json({ error: 'This link has already been used.' });
  res.json({
    hasFile: !!session.fileInfo,
    fileInfo: session.fileInfo,
    requiresPassword: !!session.password,
    hasFallback: !!session.fallbackPath,
    expiresAt: session.expiresAt,
  });
});

// Fallback: upload file to server (if WebRTC won't work)
const storage = multer.diskStorage({
  destination: UPLOAD_DIR,
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${req.params.sessionId}${ext}`);
  },
});
const upload = multer({ storage, limits: { fileSize: MAX_FILE_SIZE } });

app.post('/api/sessions/:sessionId/upload', upload.single('file'), (req, res) => {
  const session = sessions.get(req.params.sessionId);
  if (!session) return res.status(404).json({ error: 'Session not found.' });

  session.fallbackPath = req.file.path;
  session.fileInfo = {
    name: req.file.originalname,
    size: req.file.size,
    type: req.file.mimetype,
  };

  res.json({ success: true, fileInfo: session.fileInfo });
});

// Fallback download
app.get('/api/sessions/:sessionId/download', (req, res) => {
  const session = sessions.get(req.params.sessionId);
  if (!session) return res.status(404).json({ error: 'Session not found or expired.' });
  if (session.used) return res.status(410).json({ error: 'Link already used.' });
  if (!session.fallbackPath) return res.status(404).json({ error: 'No file available.' });

  session.used = true;
  res.download(session.fallbackPath, session.fileInfo.name, (err) => {
    if (!err) setTimeout(() => cleanupSession(req.params.sessionId), 5000);
  });
});

// Health check
app.get('/health', (_, res) => res.json({ status: 'ok', sessions: sessions.size }));

httpServer.listen(PORT, () => {
  console.log(`\n🚀 FileDrop backend running on http://localhost:${PORT}`);
  console.log(`   WebSocket signaling: enabled`);
  console.log(`   Max file size: ${MAX_FILE_SIZE / 1024 / 1024}MB`);
  console.log(`   Session TTL: ${SESSION_TTL_MS / 60000}min\n`);
});
