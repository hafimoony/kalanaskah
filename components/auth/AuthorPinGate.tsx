'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Lock, ArrowLeft } from 'lucide-react';

function getStorageKey(storyId: string) {
  return `kalanaskah_unlocked_${storyId}`;
}

export function markStoryUnlocked(storyId: string) {
  if (typeof window !== 'undefined') {
    sessionStorage.setItem(getStorageKey(storyId), 'true');
  }
}

export function isStoryUnlocked(storyId: string, expectedPin?: string | null): boolean {
  if (typeof window === 'undefined') return false;
  const activePin = expectedPin?.trim() || process.env.NEXT_PUBLIC_AUTHOR_PIN?.trim();
  if (!activePin) return true;
  return sessionStorage.getItem(getStorageKey(storyId)) === 'true';
}

export function verifyStoryPin(
  storyId: string,
  inputPin: string,
  expectedPin?: string | null
): boolean {
  const activePin = expectedPin?.trim() || process.env.NEXT_PUBLIC_AUTHOR_PIN?.trim();
  if (!activePin || inputPin.trim() === activePin) {
    markStoryUnlocked(storyId);
    return true;
  }
  return false;
}

type Props = {
  storyId: string;
  expectedPin?: string | null;
  onSuccess: () => void;
  onCancel?: () => void;
  isFullPage?: boolean;
};

export default function AuthorPinGate({
  storyId,
  expectedPin,
  onSuccess,
  onCancel,
  isFullPage = false,
}: Props) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (verifyStoryPin(storyId, pin, expectedPin)) {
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
        Akses Penulis Naskah
      </div>
      <h2 className="font-serif text-2xl font-medium text-[#1C1917] mb-1">
        Masukkan PIN Studio
      </h2>
      <p className="text-xs text-[#57534E] mb-5 leading-relaxed">
        Masukkan kode PIN yang dibuat oleh penulis naskah ini untuk menyunting alur atau menghapus arsip.
      </p>

      <form onSubmit={handleSubmit} className="space-y-3">
        <input
          type="password"
          value={pin}
          onChange={(e) => {
            setPin(e.target.value);
            if (error) setError(false);
          }}
          placeholder="Kode PIN penulis..."
          autoFocus
          className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#E5E2DC] rounded focus:outline-none focus:border-[#1C1917] tracking-widest"
        />

        {error && (
          <p className="text-xs text-[#8C3B2B]">PIN tidak sesuai dengan naskah ini.</p>
        )}

        <div className="flex items-center gap-2 pt-1">
          <button
            type="submit"
            className="flex-1 py-2 bg-[#1C1917] text-[#FAF9F6] text-xs font-medium rounded hover:bg-[#8C3B2B] transition-colors"
          >
            Buka Akses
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