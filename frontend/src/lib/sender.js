'use client';
import { getSocket } from './socket';

const CHUNK_SIZE = 64 * 1024; // 64KB chunks for optimal WebRTC throughput
const MAX_BUFFERED_AMOUNT = 16 * 1024 * 1024; // 16MB buffer threshold

export class FileSender {
  constructor({ sessionId, file, onProgress, onStatusChange, onError, onComplete }) {
    this.sessionId = sessionId;
    this.file = file;
    this.onProgress = onProgress;
    this.onStatusChange = onStatusChange;
    this.onError = onError;
    this.onComplete = onComplete;

    this.pc = null;
    this.dc = null;
    this.socket = getSocket();
    this.startTime = null;
    this.bytesSent = 0;
    this._cancelled = false;
  }

  async start() {
    this._setupSignaling();
    this.onStatusChange('waiting');

    // Register with signaling server
    this.socket.emit('register-session', {
      sessionId: this.sessionId,
      fileInfo: {
        name: this.file.name,
        size: this.file.size,
        type: this.file.type || 'application/octet-stream',
        lastModified: this.file.lastModified,
      },
    });
  }

  _setupSignaling() {
    const socket = this.socket;

    socket.on('receiver-connected', async ({ receiverSocketId }) => {
      if (this._cancelled) return;
      this.onStatusChange('connected');
      await this._initWebRTC();
    });

    socket.on('webrtc-answer', async ({ answer }) => {
      if (!this.pc || this._cancelled) return;
      try {
        await this.pc.setRemoteDescription(new RTCSessionDescription(answer));
      } catch (e) {
        console.error('[sender] setRemoteDescription failed', e);
      }
    });

    socket.on('webrtc-ice-candidate', async ({ candidate }) => {
      if (!this.pc || this._cancelled) return;
      try {
        if (candidate) await this.pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (e) {
        console.warn('[sender] addIceCandidate failed', e);
      }
    });

    socket.on('receiver-disconnected', () => {
      this.onStatusChange('disconnected');
    });
  }

  async _initWebRTC() {
    const config = {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:global.stun.twilio.com:3478' },
      ],
    };

    this.pc = new RTCPeerConnection(config);

    // Data channel with ordered delivery
    this.dc = this.pc.createDataChannel('filedrop', {
      ordered: true,
    });

    this.dc.binaryType = 'arraybuffer';

    this.dc.onopen = () => {
      console.log('[sender] DataChannel open — starting transfer');
      this.onStatusChange('transferring');
      this._sendFile();
    };

    this.dc.onerror = (e) => {
      console.error('[sender] DataChannel error', e);
      this.onError('WebRTC data channel error. Falling back...');
    };

    // ICE candidates
    this.pc.onicecandidate = ({ candidate }) => {
      if (candidate) {
        this.socket.emit('webrtc-ice-candidate', {
          sessionId: this.sessionId,
          candidate,
          target: 'receiver',
        });
      }
    };

    this.pc.oniceconnectionstatechange = () => {
      console.log('[sender] ICE state:', this.pc.iceConnectionState);
      if (
        this.pc.iceConnectionState === 'failed' ||
        this.pc.iceConnectionState === 'disconnected'
      ) {
        this.onError('Peer connection lost.');
      }
    };

    // Create offer
    const offer = await this.pc.createOffer();
    await this.pc.setLocalDescription(offer);

    this.socket.emit('webrtc-offer', { sessionId: this.sessionId, offer });
  }

  async _sendFile() {
    this.startTime = Date.now();
    this.bytesSent = 0;

    const file = this.file;
    const totalSize = file.size;
    const totalChunks = Math.ceil(totalSize / CHUNK_SIZE);

    // Send metadata first
    const meta = JSON.stringify({
      type: 'meta',
      name: file.name,
      size: file.size,
      mimeType: file.type || 'application/octet-stream',
      totalChunks,
    });
    this.dc.send(meta);

    // Stream file in chunks
    let chunkIndex = 0;
    let offset = 0;

    const sendNext = async () => {
      if (this._cancelled) return;
      if (offset >= totalSize) {
        // All chunks sent — send done signal
        this.dc.send(JSON.stringify({ type: 'done' }));
        this.socket.emit('transfer-complete', { sessionId: this.sessionId });
        this.onStatusChange('complete');
        this.onComplete?.();
        return;
      }

      // Backpressure: wait if buffer is full
      if (this.dc.bufferedAmount > MAX_BUFFERED_AMOUNT) {
        setTimeout(sendNext, 50);
        return;
      }

      const slice = file.slice(offset, offset + CHUNK_SIZE);
      const buffer = await slice.arrayBuffer();

      this.dc.send(buffer);

      offset += buffer.byteLength;
      this.bytesSent = offset;
      chunkIndex++;

      const progress = Math.min((offset / totalSize) * 100, 100);
      const elapsed = (Date.now() - this.startTime) / 1000;
      const speed = elapsed > 0 ? this.bytesSent / elapsed : 0;

      this.onProgress?.({ progress, speed, bytesSent: this.bytesSent, totalSize });

      // Use requestAnimationFrame to avoid blocking UI
      requestAnimationFrame(sendNext);
    };

    sendNext();
  }

  cancel() {
    this._cancelled = true;
    this.dc?.close();
    this.pc?.close();
  }
}

// ─── Fallback: send via socket ─────────────────────────────────────────────
export async function sendFallback({ sessionId, file, onProgress, onStatusChange, onComplete, onError }) {
  const socket = getSocket();
  const FALLBACK_CHUNK = 256 * 1024; // 256KB
  const totalChunks = Math.ceil(file.size / FALLBACK_CHUNK);
  const startTime = Date.now();
  let bytesSent = 0;

  onStatusChange('transferring');

  for (let i = 0; i < totalChunks; i++) {
    const slice = file.slice(i * FALLBACK_CHUNK, (i + 1) * FALLBACK_CHUNK);
    const buffer = await slice.arrayBuffer();

    socket.emit('fallback-chunk', {
      sessionId,
      chunk: buffer,
      chunkIndex: i,
      totalChunks,
    });

    bytesSent += buffer.byteLength;
    const elapsed = (Date.now() - startTime) / 1000;
    const speed = elapsed > 0 ? bytesSent / elapsed : 0;
    onProgress?.({
      progress: (bytesSent / file.size) * 100,
      speed,
      bytesSent,
      totalSize: file.size,
    });

    // Throttle slightly to avoid flooding
    await new Promise((r) => setTimeout(r, 5));
  }

  socket.emit('transfer-complete', { sessionId });
  onStatusChange('complete');
  onComplete?.();
}
