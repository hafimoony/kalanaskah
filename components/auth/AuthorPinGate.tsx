'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Lock, ArrowLeft } from 'lucide-react';

export type PinPurpose = 'studio' | 'read_private' | 'visibility' | 'delete';

function getStorageKey(storyId: string, scope: 'studio' | 'read_private') {
  return `kalanaskah_${scope}_${storyId}`;
}

export function markStoryUnlocked(
  storyId: string,
  scope: 'studio' | 'read_private' = 'studio'
) {
  if (typeof window !== 'undefined') {
    sessionStorage.setItem(getStorageKey(storyId, scope), 'true');
  }
}

export function isStoryUnlocked(
  storyId: string,
  expectedPin?: string | null,
  scope: 'studio' | 'read_private' = 'studio'
): boolean {
  if (typeof window === 'undefined') return false;
  const activePin = expectedPin?.trim() || process.env.NEXT_PUBLIC_AUTHOR_PIN?.trim();
  if (!activePin) return true;
  return sessionStorage.getItem(getStorageKey(storyId, scope)) === 'true';
}

export function verifyStoryPin(
  storyId: string,
  inputPin: string,
  expectedPin?: string | null,
  scope?: 'studio' | 'read_private'
): boolean {
  const activePin = expectedPin?.trim() || process.env.NEXT_PUBLIC_AUTHOR_PIN?.trim();
  if (!activePin || inputPin.trim() === activePin) {
    if (scope) markStoryUnlocked(storyId, scope);
    return true;
  }
  return false;
}

const PURPOSE_TEXT: Record<PinPurpose, { badge: string; title: string; desc: string }> = {
  studio: {
    badge: 'Akses Studio',
    title: 'Masukkan PIN Studio',
    desc: 'Masukkan kode PIN naskah ini untuk menyunting adegan dan alur cerita.',
  },
  read_private: {
    badge: 'Bacaan Privat',
    title: 'Naskah Terkunci PIN',
    desc: 'Penulis mengatur naskah ini sebagai bacaan privat. Masukkan PIN akses dari penulis untuk mulai membaca.',
  },
  visibility: {
    badge: 'Ubah Visibilitas',
    title: 'Konfirmasi PIN Penulis',
    desc: 'Masukkan PIN naskah untuk mengubah status antara Publik, Privat, atau Draf.',
  },
  delete: {
    badge: 'Hapus Arsip',
    title: 'Konfirmasi Hapus Naskah',
    desc: 'Tindakan ini permanen. Masukkan PIN naskah untuk mengonfirmasi penghapusan.',
  },
};

type Props = {
  storyId: string;
  expectedPin?: string | null;
  purpose?: PinPurpose;
  onSuccess: () => void;
  onCancel?: () => void;
  isFullPage?: boolean;
};

export default function AuthorPinGate({
  storyId,
  expectedPin,
  purpose = 'studio',
  onSuccess,
  onCancel,
  isFullPage = false,
}: Props) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);

  const info = PURPOSE_TEXT[purpose];

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const scope =
      purpose === 'studio' || purpose === 'read_private' ? purpose : undefined;

    if (verifyStoryPin(storyId, pin, expectedPin, scope)) {
      setError(false);
      onSuccess();
    } else {
      setError(true);
    }
  }

  const card = (
    <div className="w-full max-w-sm bg-white border border-[#E5E2DC] rounded-lg p-6">
      <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#8C3B2B] mb-2">
        <Lock className="w-3.5 h-3.5" />
        {info.badge}
      </div>
      <h2 className="font-serif text-2xl font-medium text-[#1C1917] mb-1">
        {info.title}
      </h2>
      <p className="text-xs text-[#57534E] mb-5 leading-relaxed">{info.desc}</p>

      <form onSubmit={handleSubmit} className="space-y-3">
        <input
          type="password"
          value={pin}
          onChange={(e) => {
            setPin(e.target.value);
            if (error) setError(false);
          }}
          placeholder="Masukkan PIN..."
          autoFocus
          className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#E5E2DC] rounded focus:outline-none focus:border-[#1C1917] tracking-widest"
        />

        {error && (
          <p className="text-xs text-[#8C3B2B]">PIN tidak sesuai. Silakan coba lagi.</p>
        )}

        <div className="flex items-center gap-2 pt-1">
          <button
            type="submit"
            className="flex-1 py-2 bg-[#1C1917] text-[#FAF9F6] text-xs font-medium rounded hover:bg-[#8C3B2B] transition-colors"
          >
            Konfirmasi
          </button>
          {isFullPage ? (
            <Link
              href="/"
              className="px-3 py-2 border border-[#E5E2DC] text-xs text-[#57534E] rounded hover:border-[#1C1917] flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Katalog
            </Link>
          ) : (
            onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="px-3 py-2 border border-[#E5E2DC] text-xs text-[#57534E] rounded hover:border-[#1C1917]"
              >
                Batal
              </button>
            )
          )}
        </div>
      </form>
    </div>
  );

  if (isFullPage) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center px-6">
        {card}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-[#1C1917]/40 backdrop-blur-[1px] flex items-center justify-center px-6">
      {card}
    </div>
  );
}