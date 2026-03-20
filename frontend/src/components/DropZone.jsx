'use client';
import { useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { Upload, Plus } from 'lucide-react';
import clsx from 'clsx';
import { formatBytes, getFileIcon } from '@/lib/utils';

const MAX_SIZE_MB = parseInt(process.env.NEXT_PUBLIC_MAX_FILE_MB || '500');
const MAX_SIZE_BYTES = MAX_SIZE_MB * 1024 * 1024;

export default function DropZone({ onFilesSelected, multiple = false, compact = false }) {
  const onDrop = useCallback(
    (accepted, rejected) => {
      if (rejected.length > 0) {
        const err = rejected[0].errors[0];
        alert(err.code === 'file-too-large'
          ? `File too large. Max size is ${MAX_SIZE_MB}MB.`
          : err.message
        );
        return;
      }
      if (accepted.length > 0) {
        onFilesSelected(multiple ? accepted : [accepted[0]]);
      }
    },
    [onFilesSelected, multiple]
  );

  const { getRootProps, getInputProps, isDragActive, isDragReject } = useDropzone({
    onDrop,
    multiple,
    maxSize: MAX_SIZE_BYTES,
    noClick: false,
  });

  if (compact) {
    return (
      <div
        {...getRootProps()}
        className={clsx(
          'flex items-center gap-3 px-4 py-3 rounded-xl cursor-pointer transition-all duration-200',
          'border border-dashed border-surface-400 hover:border-brand-500',
          'bg-surface-800 hover:bg-surface-700',
          isDragActive && 'dropzone-active'
        )}
      >
        <input {...getInputProps()} />
        <Plus size={18} className="text-brand-500" />
        <span className="text-sm text-white/60">Add more files</span>
      </div>
    );
  }

  return (
    <div
      {...getRootProps()}
      className={clsx(
        'relative flex flex-col items-center justify-center',
        'w-full min-h-[280px] rounded-2xl cursor-pointer',
        'border-2 border-dashed transition-all duration-300',
        'group select-none',
        isDragActive && !isDragReject
          ? 'dropzone-active border-brand-500'
          : isDragReject
          ? 'border-red-500 bg-red-500/5'
          : 'border-surface-400 hover:border-brand-500/60 bg-surface-800/50 hover:bg-surface-800'
      )}
    >
      <input {...getInputProps()} />

      {/* Background icon grid decoration */}
      <div className="absolute inset-0 overflow-hidden rounded-2xl opacity-10 pointer-events-none">
        <div className="absolute top-4 left-6 text-3xl rotate-12">🎬</div>
        <div className="absolute top-8 right-10 text-2xl -rotate-6">📄</div>
        <div className="absolute bottom-6 left-10 text-2xl rotate-6">🖼️</div>
        <div className="absolute bottom-8 right-6 text-3xl -rotate-12">🎵</div>
      </div>

      <div className="relative z-10 flex flex-col items-center gap-4 px-8 py-8 text-center">
        {/* Upload icon */}
        <div className={clsx(
          'w-20 h-20 rounded-2xl flex items-center justify-center transition-all duration-300',
          'file-icon-bg',
          isDragActive ? 'scale-110' : 'group-hover:scale-105'
        )}>
          <Upload
            size={36}
            className={clsx(
              'transition-all duration-300',
              isDragActive ? 'text-brand-400 -translate-y-1' : 'text-brand-500 group-hover:-translate-y-0.5'
            )}
          />
        </div>

        <div>
          <p className="text-lg font-semibold text-white">
            {isDragActive
              ? isDragReject
                ? 'File not supported'
                : 'Drop it here!'
              : 'Drop your file here'}
          </p>
          <p className="text-sm text-white/50 mt-1">
            or{' '}
            <span className="text-brand-500 underline underline-offset-2">browse</span>
            {' '}to choose
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-white/30 font-mono">
          <span>Any file type</span>
          <span>·</span>
          <span>Up to {MAX_SIZE_MB}MB</span>
          {multiple && (
            <>
              <span>·</span>
              <span>Multiple files</span>
            </>
          )}
        </div>
      </div>

      {/* Corner accents */}
      <div className="absolute top-3 left-3 w-4 h-4 border-t-2 border-l-2 border-brand-500/30 rounded-tl-md pointer-events-none" />
      <div className="absolute top-3 right-3 w-4 h-4 border-t-2 border-r-2 border-brand-500/30 rounded-tr-md pointer-events-none" />
      <div className="absolute bottom-3 left-3 w-4 h-4 border-b-2 border-l-2 border-brand-500/30 rounded-bl-md pointer-events-none" />
      <div className="absolute bottom-3 right-3 w-4 h-4 border-b-2 border-r-2 border-brand-500/30 rounded-br-md pointer-events-none" />
    </div>
  );
}
