'use client';

import { useState } from 'react';
import { useAuthStore } from '@/lib/authStore';
import { UserCheck, X } from 'lucide-react';

type Props = {
  onClose: () => void;
  onSuccess?: () => void;
};

export default function AuthorAuthModal({ onClose, onSuccess }: Props) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { login, register } = useAuthStore();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    const res =
      mode === 'login'
        ? await login(username, password)
        : await register(username, password);

    setSubmitting(false);

    if (!res.ok) {
      setError(res.error || 'Terjadi kesalahan.');
      return;
    }

    onSuccess?.();
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 bg-[#1C1917]/40 backdrop-blur-[1px] flex items-center justify-center px-6">
      <div className="w-full max-w-sm bg-white border border-[#E5E2DC] rounded-lg p-6">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#8C3B2B]">
            <UserCheck className="w-3.5 h-3.5" />
            Akun Penulis
          </div>
          <button onClick={onClose} className="text-[#78716C] hover:text-[#1C1917]">
            <X className="w-4 h-4" />
          </button>
        </div>

        <h2 className="font-serif text-2xl font-medium text-[#1C1917] mb-1">
          {mode === 'login' ? 'Masuk ke Ruang Penulis' : 'Buat Akun Penulis'}
        </h2>
        <p className="text-xs text-[#57534E] mb-4 leading-relaxed">
          Akun penulis menjaga naskah berstatus <strong>Draf</strong> tetap pribadi dan tersembunyi dari katalog publik.
        </p>

        <div className="grid grid-cols-2 gap-1 p-1 bg-[#FAF9F6] border border-[#E5E2DC] rounded mb-4 text-xs">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`py-1.5 rounded font-medium transition-colors ${
              mode === 'login' ? 'bg-[#1C1917] text-[#FAF9F6]' : 'text-[#57534E]'
            }`}
          >
            Masuk
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`py-1.5 rounded font-medium transition-colors ${
              mode === 'register' ? 'bg-[#1C1917] text-[#FAF9F6]' : 'text-[#57534E]'
            }`}
          >
            Daftar Baru
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-[#57534E] mb-1">
              Username
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Contoh: hafimoony"
              required
              autoFocus
              className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#E5E2DC] rounded focus:outline-none focus:border-[#1C1917]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#57534E] mb-1">
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 4 karakter"
              required
              className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#E5E2DC] rounded focus:outline-none focus:border-[#1C1917]"
            />
          </div>

          {error && <p className="text-xs text-[#8C3B2B]">{error}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 bg-[#1C1917] text-[#FAF9F6] text-xs font-medium rounded hover:bg-[#8C3B2B] transition-colors disabled:opacity-50"
          >
            {submitting
              ? 'Memproses...'
              : mode === 'login'
              ? 'Masuk'
              : 'Daftar & Masuk'}
          </button>
        </form>
      </div>
    </div>
  );
}