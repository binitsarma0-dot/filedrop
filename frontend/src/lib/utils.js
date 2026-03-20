export function formatBytes(bytes, decimals = 1) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

export function formatSpeed(bytesPerSec) {
  return `${formatBytes(bytesPerSec)}/s`;
}

export function getFileIcon(mimeType = '', fileName = '') {
  const ext = fileName.split('.').pop()?.toLowerCase();
  const type = mimeType.split('/')[0];

  if (type === 'image') return '🖼️';
  if (type === 'video') return '🎬';
  if (type === 'audio') return '🎵';
  if (type === 'text') return '📄';
  if (mimeType.includes('pdf')) return '📕';
  if (mimeType.includes('zip') || mimeType.includes('archive') || ext === 'zip' || ext === 'rar') return '🗜️';
  if (mimeType.includes('word') || ext === 'doc' || ext === 'docx') return '📝';
  if (mimeType.includes('excel') || ext === 'xls' || ext === 'xlsx') return '📊';
  if (mimeType.includes('powerpoint') || ext === 'ppt' || ext === 'pptx') return '📊';
  if (mimeType.includes('javascript') || mimeType.includes('json') || type === 'application') return '⚙️';
  return '📁';
}

export function estimateTime(bytesRemaining, bytesPerSec) {
  if (bytesPerSec <= 0) return '—';
  const secs = bytesRemaining / bytesPerSec;
  if (secs < 60) return `${Math.ceil(secs)}s`;
  return `${Math.ceil(secs / 60)}m`;
}

export function saveToHistory(entry) {
  try {
    const existing = JSON.parse(localStorage.getItem('filedrop-history') || '[]');
    existing.unshift({ ...entry, timestamp: Date.now() });
    localStorage.setItem('filedrop-history', JSON.stringify(existing.slice(0, 20)));
  } catch {}
}

export function getHistory() {
  try {
    return JSON.parse(localStorage.getItem('filedrop-history') || '[]');
  } catch {
    return [];
  }
}

export function clearHistory() {
  try {
    localStorage.removeItem('filedrop-history');
  } catch {}
}
