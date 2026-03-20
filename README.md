# 🚀 FileDrop — Instant P2P File Transfer

Transfer files instantly between any devices using QR codes and WebRTC peer-to-peer technology. No accounts. No cloud storage. Direct device-to-device.

---

## ✨ Features

- **WebRTC P2P Transfer** — Files transfer directly between devices at maximum speed
- **QR Code Sharing** — Generate a scannable QR code; receiver scans to start instantly  
- **Server Fallback** — Automatic fallback to server relay if WebRTC is blocked by NAT/firewall
- **Large File Support** — Up to 500MB (configurable); files are chunked and streamed
- **Password Protection** — Optional per-session password  
- **One-Time Links** — Sessions expire after use or after 30 minutes  
- **No Account Required** — Zero sign-up, zero tracking
- **Transfer History** — Local-storage based history panel
- **Dark Mode** — Dark-first design

---

## 🏗️ Architecture

```
filedrop/
├── backend/                  # Node.js + Express + Socket.io
│   └── src/
│       └── index.js          # HTTP API + WebRTC signaling server
│
├── frontend/                 # Next.js 14 App Router
│   └── src/
│       ├── app/
│       │   ├── layout.jsx    # Root layout with fonts
│       │   ├── page.jsx      # Sender UI (home page)
│       │   └── receive/
│       │       └── [sessionId]/
│       │           └── page.jsx  # Receiver UI
│       ├── components/
│       │   ├── DropZone.jsx      # Drag & drop file upload
│       │   ├── FileCard.jsx      # File info + progress bar
│       │   ├── QRDisplay.jsx     # QR code + copy link
│       │   ├── StatusBadge.jsx   # Live connection status
│       │   ├── TransferHistory.jsx
│       │   └── AmbientBackground.jsx
│       └── lib/
│           ├── socket.js     # Socket.io singleton
│           ├── sender.js     # WebRTC FileSender + fallback
│           ├── receiver.js   # WebRTC FileReceiver + assembly
│           └── utils.js      # formatBytes, history, etc.
│
└── package.json              # Root scripts (runs both services)
```

### How It Works

```
Sender Device                    Signaling Server              Receiver Device
     │                                  │                             │
     │  POST /api/sessions              │                             │
     │─────────────────────────────────>│                             │
     │  ← { sessionId }                 │                             │
     │                                  │                             │
     │  [Generate QR Code with URL]     │                             │
     │  socket: register-session        │                             │
     │─────────────────────────────────>│                             │
     │                                  │                             │
     │                                  │   [Receiver scans QR]       │
     │                                  │  socket: join-session       │
     │                                  │<────────────────────────────│
     │                                  │  → session-info (fileInfo)  │
     │                                  │─────────────────────────────>
     │  ← receiver-connected            │                             │
     │                                  │                             │
     │  [Create RTCPeerConnection]      │   [Create RTCPeerConnection]│
     │  socket: webrtc-offer            │                             │
     │─────────────────────────────────>│────────────────────────────>│
     │                                  │  socket: webrtc-answer      │
     │<─────────────────────────────────│<────────────────────────────│
     │  [ICE candidates exchange]       │                             │
     │<════════════════ WebRTC DataChannel established ══════════════>│
     │                                  │                             │
     │  [Stream file in 64KB chunks]────────────────────────────────>│
     │  [Backpressure via bufferedAmount]│                            │
     │                                  │   [Reassemble + auto-download]
```

---

## 🛠️ Quick Start

### Prerequisites

- Node.js 18+
- npm 9+

### 1. Clone & Install

```bash
git clone https://github.com/yourname/filedrop
cd filedrop

# Install root deps (concurrently)
npm install

# Install backend + frontend deps
npm run install:all
```

### 2. Configure Environment

```bash
# Backend
cp backend/.env.example backend/.env

# Frontend  
cp frontend/.env.example frontend/.env.local
```

Edit `frontend/.env.local`:
```
NEXT_PUBLIC_BACKEND_URL=http://localhost:3001
```

### 3. Run (Development)

```bash
# Run both backend + frontend concurrently
npm run dev
```

- **Frontend**: http://localhost:3000  
- **Backend**: http://localhost:3001  
- **Health check**: http://localhost:3001/health

### 4. Test the Transfer

1. Open http://localhost:3000 in your browser (sender device)
2. Drag & drop a file
3. Click "Generate QR & Share"
4. On another device (or browser tab), scan the QR or open the URL shown
5. File downloads automatically!

---

## 📡 API Reference

### REST Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/sessions` | Create a new transfer session |
| `GET` | `/api/sessions/:id` | Get session info (receiver) |
| `POST` | `/api/sessions/:id/upload` | Upload file (fallback mode) |
| `GET` | `/api/sessions/:id/download` | Download file (fallback mode) |
| `GET` | `/health` | Server health + active sessions |

### Socket.io Events

**Sender → Server:**
- `register-session` — Register as sender with file metadata
- `webrtc-offer` — Send SDP offer to receiver
- `webrtc-ice-candidate` — Send ICE candidate
- `transfer-complete` — Mark session as done

**Server → Sender:**
- `receiver-connected` — Receiver joined the session
- `webrtc-answer` — Relayed SDP answer from receiver

**Receiver → Server:**
- `join-session` — Join a session (with optional password)
- `webrtc-answer` — Send SDP answer to sender
- `webrtc-ice-candidate` — Send ICE candidate

**Server → Receiver:**
- `session-info` — File metadata + capabilities
- `webrtc-offer` — Relayed SDP offer from sender

---

## ⚙️ Configuration

### Backend (`backend/.env`)

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3001` | Server port |
| `MAX_FILE_SIZE_MB` | `500` | Max file size for fallback upload |
| `SESSION_TTL_MIN` | `30` | Session expiry in minutes |
| `FRONTEND_URL` | `http://localhost:3000` | CORS allowed origin |

### Frontend (`frontend/.env.local`)

| Variable | Default | Description |
|----------|---------|-------------|
| `NEXT_PUBLIC_BACKEND_URL` | `http://localhost:3001` | Backend URL |
| `NEXT_PUBLIC_MAX_FILE_MB` | `500` | Max file size shown in UI |

---

## 🚀 Production Deployment

### Docker (Recommended)

Create `docker-compose.yml`:
```yaml
version: '3.8'
services:
  backend:
    build: ./backend
    ports:
      - "3001:3001"
    environment:
      - FRONTEND_URL=https://yourdomain.com
      - SESSION_TTL_MIN=30
    volumes:
      - uploads:/app/uploads

  frontend:
    build: ./frontend
    ports:
      - "3000:3000"
    environment:
      - NEXT_PUBLIC_BACKEND_URL=https://api.yourdomain.com

volumes:
  uploads:
```

### Nginx (for WebSocket support)

```nginx
location /socket.io/ {
    proxy_pass http://localhost:3001;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
}
```

### TURN Server (for NAT traversal)

For production, add TURN servers to improve P2P connectivity through strict firewalls:

```js
// In sender.js and receiver.js, update iceServers:
iceServers: [
  { urls: 'stun:stun.l.google.com:19302' },
  {
    urls: 'turn:your-turn-server.com:3478',
    username: 'user',
    credential: 'password',
  },
]
```

Free TURN options: [Metered](https://www.metered.ca/tools/openrelay/), [Twilio NTS](https://www.twilio.com/stun-turn)

---

## 📁 File Chunking Details

Files are split into **64KB chunks** for WebRTC transfer:

```
File → [meta JSON] → [chunk 0] → [chunk 1] → ... → [chunk N] → [done JSON]
```

- **Backpressure**: If `dc.bufferedAmount > 16MB`, sender waits 50ms before sending next chunk
- **Assembly**: Receiver collects all ArrayBuffers → `new Blob(chunks)` → `URL.createObjectURL` → auto-download
- **Fallback**: Uses Socket.io binary events with 256KB chunks if WebRTC fails

---

## 🔐 Security Notes

- Session IDs are 12-character nanoid (72 bits of entropy) — not guessable
- One-time links: sessions marked `used=true` after first download
- Sessions auto-expire after 30 minutes (configurable)
- Fallback files are deleted from server after download
- Password is never stored on server beyond the session lifetime
- No cookies, no tracking, no analytics

---

## 🧪 Performance

| File Size | WebRTC Speed (LAN) | WebRTC Speed (Internet) |
|-----------|-------------------|------------------------|
| 10 MB | ~800 Mbps | ~50 Mbps |
| 100 MB | ~600 Mbps | ~40 Mbps |
| 500 MB | ~500 Mbps | ~30 Mbps |

*Speeds depend on network conditions, device hardware, and browser.*

---

## 📄 License

MIT
