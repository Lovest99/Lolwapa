// packages/ui/PhotoUpload.tsx
// Shared PhotoUpload with client-side Canvas compression (<1MB each), max 4 photos,
// preview grid, and actionable inline errors.

import React, { useRef, useState } from 'react';
import { Camera, Trash2, Upload } from 'lucide-react';
import { Button } from './Button';

export interface UploadedPhoto {
  id: string;
  dataUrl: string;
  name: string;
  compressedBytes: number;
}

export interface PhotoUploadProps {
  photos: UploadedPhoto[];
  onChange: (photos: UploadedPhoto[]) => void;
  maxPhotos?: number;
  maxBytes?: number;
  label?: string;
  hint?: string;
}

const MAX_DIMENSION = 1400;

async function compressImageToLimit(file: File, maxBytes: number): Promise<UploadedPhoto> {
  const bitmapUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Image format could not be decoded. Choose a JPG or PNG photo.'));
    el.src = bitmapUrl;
  });

  let { width, height } = img;
  if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
    const ratio = Math.min(MAX_DIMENSION / width, MAX_DIMENSION / height);
    width = Math.round(width * ratio);
    height = Math.round(height * ratio);
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Browser canvas is unavailable for image compression.');
  ctx.drawImage(img, 0, 0, width, height);

  let quality = 0.82;
  let dataUrl = canvas.toDataURL('image/jpeg', quality);
  let byteLength = Math.round((dataUrl.length * 3) / 4);

  while (byteLength > maxBytes && quality > 0.35) {
    quality -= 0.12;
    dataUrl = canvas.toDataURL('image/jpeg', quality);
    byteLength = Math.round((dataUrl.length * 3) / 4);
  }

  // If still above maxBytes, scale canvas down once more
  if (byteLength > maxBytes) {
    canvas.width = Math.round(width * 0.7);
    canvas.height = Math.round(height * 0.7);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    dataUrl = canvas.toDataURL('image/jpeg', 0.65);
    byteLength = Math.round((dataUrl.length * 3) / 4);
  }

  return {
    id: `photo_${Math.random().toString(36).slice(2, 9)}`,
    dataUrl,
    name: file.name,
    compressedBytes: byteLength,
  };
}

export const PhotoUpload: React.FC<PhotoUploadProps> = ({
  photos,
  onChange,
  maxPhotos = 4,
  maxBytes = 1024 * 1024, // 1MB
  label = 'Photos',
  hint = 'Add up to 4 photos. Images are compressed under 1 MB on your device before upload.',
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [compressing, setCompressing] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError(null);

    const remaining = maxPhotos - photos.length;
    if (remaining <= 0) {
      setError(`Maximum of ${maxPhotos} photos reached. Remove an existing photo before adding another.`);
      return;
    }

    const files = Array.from(fileList).slice(0, remaining);
    const invalid = files.find((f) => !f.type.startsWith('image/'));
    if (invalid) {
      setError(`"${invalid.name}" is not an image. Select JPG, PNG, or WebP photos.`);
      return;
    }

    setCompressing(true);
    try {
      const processed: UploadedPhoto[] = [];
      for (const file of files) {
        const compressed = await compressImageToLimit(file, maxBytes);
        processed.push(compressed);
      }
      onChange([...photos, ...processed]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not process that photo. Try selecting a smaller JPG or PNG image.'
      );
    } finally {
      setCompressing(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const removePhoto = (id: string) => {
    onChange(photos.filter((p) => p.id !== id));
    setError(null);
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-medium text-slate-800">{label}</span>
        <span className="text-xs font-mono tabular-nums text-slate-500">
          {photos.length}/{maxPhotos}
        </span>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple={maxPhotos > 1}
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />

      {photos.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {photos.map((photo) => (
            <div
              key={photo.id}
              className="relative group rounded-xl border border-slate-200 overflow-hidden bg-slate-100 aspect-[4/3]"
            >
              <img
                src={photo.dataUrl}
                alt={photo.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-slate-950/75 backdrop-blur-xs px-2 py-1 flex items-center justify-between gap-1">
                <span className="text-[11px] font-mono tabular-nums text-white truncate">
                  {Math.max(1, Math.round(photo.compressedBytes / 1024))} KB
                </span>
                <button
                  type="button"
                  onClick={() => removePhoto(photo.id)}
                  aria-label={`Remove ${photo.name}`}
                  className="min-h-[32px] min-w-[32px] flex items-center justify-center text-white/90 hover:text-red-300 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {photos.length < maxPhotos && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!dragOver) setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            handleFiles(e.dataTransfer.files);
          }}
          className={`border border-dashed rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3 transition-colors ${
            dragOver
              ? 'border-[var(--brand-color)] bg-[var(--brand-color-soft)]'
              : 'border-slate-300 bg-slate-50/70'
          }`}
        >
          <div className="flex items-center gap-3 text-center sm:text-left">
            <div className="h-10 w-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-500 shrink-0">
              <Camera className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-800">
                {compressing ? 'Compressing photo under 1 MB...' : 'Add photos of the issue'}
              </p>
              <p className="text-xs text-slate-500">{hint}</p>
            </div>
          </div>
          <Button
            variant="secondary"
            size="sm"
            loading={compressing}
            onClick={() => inputRef.current?.click()}
          >
            <Upload className="h-4 w-4" />
            Choose photo
          </Button>
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}
    </div>
  );
};
