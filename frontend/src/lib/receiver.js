'use client';
import { getSocket } from './socket';

export class FileReceiver {
  constructor({ sessionId, password, onProgress, onStatusChange, onError, onComplete }) {
    this.sessionId = sessionId;
    this.password = password;
    this.onProgress = onProgress;
    this.onStatusChange = onStatusChange;
    this.onError = onError;
    this.onComplete = onComplete;

    this.pc = null;
    this.socket = getSocket();
    this.chunks = [];
    this.receivedBytes = 0;
    this.fileMeta = null;
    this.startTime = null;
    this._useFallback = false;
    this._fallbackChunks = {};
    this._fallbackReceived = 0;
  }

  start() {
    const socket = this.socket;

    socket.emit('join-session', {
      sessionId: this.sessionId,
      password: this.password,
    });

    socket.on('error', ({ message }) => {
      this.onError(message);
    });

    socket.on('session-info', ({ fileInfo, hasFallback }) => {
      if (hasFallback && !this._supportsWebRTC()) {
        this._useFallback = true;
        this.fileMeta = fileInfo;
        this.onStatusChange('fallback-ready');
        return;
      }
      this.onStatusChange('connected');
    });

    socket.on('webrtc-offer', async ({ offer }) => {
      await this._handleOffer(offer);
    });

    socket.on('webrtc-ice-candidate', async ({ candidate }) => {
      if (!this.pc) return;
      try {
        if (candidate) await this.pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (e) {
        console.warn('[receiver] addIceCandidate failed', e);
      }
    });

    // Fallback: receive chunks via socket
    socket.on('fallback-chunk', ({ chunk, chunkIndex, totalChunks }) => {
      this._fallbackChunks[chunkIndex] = chunk;
      this._fallbackReceived++;

      const progress = (this._fallbackReceived / totalChunks) * 100;
      this.onProgress?.({ progress, speed: 0, bytesSent: 0, totalSize: 0 });

      if (this._fallbackReceived === totalChunks) {
        this._assembleFallback(totalChunks);
      }
    });

    socket.on('sender-disconnected', () => {
      this.onError('Sender disconnected. Transfer cancelled.');
    });

    socket.on('transfer-complete', () => {
      // Will be handled by data channel 'done' message
    });
  }

  _supportsWebRTC() {
    return typeof RTCPeerConnection !== 'undefined';
  }

  async _handleOffer(offer) {
    const config = {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:global.stun.twilio.com:3478' },
      ],
    };

    this.pc = new RTCPeerConnection(config);

    this.pc.ondatachannel = ({ channel }) => {
      channel.binaryType = 'arraybuffer';

      channel.onmessage = ({ data }) => {
        if (typeof data === 'string') {
          const msg = JSON.parse(data);
          if (msg.type === 'meta') {
            this.fileMeta = msg;
            this.chunks = new Array(msg.totalChunks);
            this.startTime = Date.now();
            this.onStatusChange('transferring');
          } else if (msg.type === 'done') {
            this._assembleAndDownload();
          }
        } else {
          // Binary chunk
          this.chunks.push(data);
          this.receivedBytes += data.byteLength;

          const progress = this.fileMeta
            ? Math.min((this.receivedBytes / this.fileMeta.size) * 100, 99)
            : 0;
          const elapsed = (Date.now() - this.startTime) / 1000;
          const speed = elapsed > 0 ? this.receivedBytes / elapsed : 0;

          this.onProgress?.({
            progress,
            speed,
            bytesSent: this.receivedBytes,
            totalSize: this.fileMeta?.size || 0,
          });
        }
      };

      channel.onerror = (e) => {
        console.error('[receiver] DataChannel error', e);
        this.onError('Data channel error during transfer.');
      };
    };

    this.pc.onicecandidate = ({ candidate }) => {
      if (candidate) {
        this.socket.emit('webrtc-ice-candidate', {
          sessionId: this.sessionId,
          candidate,
          target: 'sender',
        });
      }
    };

    this.pc.oniceconnectionstatechange = () => {
      if (this.pc.iceConnectionState === 'failed') {
        this.onError('Peer connection failed.');
      }
    };

    await this.pc.setRemoteDescription(new RTCSessionDescription(offer));
    const answer = await this.pc.createAnswer();
    await this.pc.setLocalDescription(answer);

    this.socket.emit('webrtc-answer', { sessionId: this.sessionId, answer });
  }

  _assembleAndDownload() {
    if (!this.fileMeta) return;

    const blob = new Blob(this.chunks, { type: this.fileMeta.mimeType });
    this._triggerDownload(blob, this.fileMeta.name);

    this.onProgress?.({ progress: 100, speed: 0, bytesSent: blob.size, totalSize: blob.size });
    this.onStatusChange('complete');
    this.onComplete?.({ fileName: this.fileMeta.name, fileSize: blob.size });
  }

  _assembleFallback(totalChunks) {
    const orderedChunks = Array.from({ length: totalChunks }, (_, i) => this._fallbackChunks[i]);
    const blob = new Blob(orderedChunks, {
      type: this.fileMeta?.type || 'application/octet-stream',
    });
    this._triggerDownload(blob, this.fileMeta?.name || 'download');
    this.onProgress?.({ progress: 100, speed: 0, bytesSent: blob.size, totalSize: blob.size });
    this.onStatusChange('complete');
    this.onComplete?.({ fileName: this.fileMeta?.name, fileSize: blob.size });
  }

  _triggerDownload(blob, fileName) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 1000);
  }

  // For server fallback download
  triggerServerDownload(sessionId, backendUrl) {
    const url = `${backendUrl}/api/sessions/${sessionId}/download`;
    const a = document.createElement('a');
    a.href = url;
    a.download = this.fileMeta?.name || 'download';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    this.onStatusChange('complete');
    this.onComplete?.({ fileName: this.fileMeta?.name });
  }

  destroy() {
    this.pc?.close();
  }
}
