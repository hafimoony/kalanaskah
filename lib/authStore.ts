import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { supabase } from './supabase';

export type AuthUser = {
  id: string;
  username: string;
};

type AuthState = {
  user: AuthUser | null;
  login: (username: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  register: (username: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => void;
};

async function hashPassword(raw: string): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const encoder = new TextEncoder();
    const data = encoder.encode(raw);
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return btoa(unescape(encodeURIComponent(raw)));
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,

      login: async (username, password) => {
        const cleanUser = username.trim().toLowerCase();
        if (!cleanUser || !password) {
          return { ok: false, error: 'Username dan password wajib diisi.' };
        }

        const passwordHash = await hashPassword(password);
        const { data, error } = await supabase
          .from('authors')
          .select('id, username, password_hash')
          .eq('username', cleanUser)
          .maybeSingle();

        if (error || !data) {
          return { ok: false, error: 'Username tidak ditemukan.' };
        }

        if (data.password_hash !== passwordHash) {
          return { ok: false, error: 'Password salah.' };
        }

        set({ user: { id: data.id, username: data.username } });
        return { ok: true };
      },

      register: async (username, password) => {
        const cleanUser = username.trim().toLowerCase();
        if (cleanUser.length < 3) {
          return { ok: false, error: 'Username minimal 3 karakter.' };
        }
        if (password.length < 4) {
          return { ok: false, error: 'Password minimal 4 karakter.' };
        }

        const { data: existing } = await supabase
          .from('authors')
          .select('id')
          .eq('username', cleanUser)
          .maybeSingle();

        if (existing) {
          return { ok: false, error: 'Username sudah dipakai penulis lain.' };
        }

        const passwordHash = await hashPassword(password);
        const { data, error } = await supabase
          .from('authors')
          .insert({ username: cleanUser, password_hash: passwordHash })
          .select('id, username')
          .single();

        if (error || !data) {
          return { ok: false, error: 'Gagal membuat akun penulis.' };
        }

        set({ user: { id: data.id, username: data.username } });
        return { ok: true };
      },

      logout: () => set({ user: null }),
    }),
    {
      name: 'kalanaskah-author-auth',
    }
  )
);