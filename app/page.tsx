'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase, Story, StoryVisibility } from '@/lib/supabase';
import { useAuthStore } from '@/lib/authStore';
import AuthorAuthModal from '@/components/auth/AuthorAuthModal';
import AuthorPinGate, { markStoryUnlocked } from '@/components/auth/AuthorPinGate';
import {
  BookOpen,
  Feather,
  Plus,
  Trash2,
  Search,
  Lock,
  EyeOff,
  Globe,
  User,
  LogOut,
  Heart,
  Eye,
  Clock,
  Tag,
} from 'lucide-react';

type WordStats = Record<string, { words: number; minutes: number }>;

export default function HomePage() {
  const router = useRouter();
  const { user, logout } = useAuthStore();

  const [stories, setStories] = useState<Story[]>([]);
  const [wordStats, setWordStats] = useState<WordStats>({});

  const [title, setTitle] = useState('');
  const [synopsis, setSynopsis] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [customPin, setCustomPin] = useState('');
  const [initialVisibility, setInitialVisibility] = useState<StoryVisibility>('public');

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'public' | 'mine'>('public');

  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Story | null>(null);
  const [visibilityTarget, setVisibilityTarget] = useState<{
    story: Story;
    nextVisibility: StoryVisibility;
  } | null>(null);

  async function fetchStories() {
    setLoading(true);
    const [storiesRes, nodesRes] = await Promise.all([
      supabase.from('stories').select('*').order('created_at', { ascending: false }),
      supabase.from('story_nodes').select('story_id, content'),
    ]);

    setStories(storiesRes.data || []);

    const counts: Record<string, number> = {};
    (nodesRes.data || []).forEach((n) => {
      const words = (n.content || '').trim().split(/\s+/).filter(Boolean).length;
      counts[n.story_id] = (counts[n.story_id] || 0) + words;
    });

    const computed: WordStats = {};
    Object.entries(counts).forEach(([id, words]) => {
      computed[id] = {
        words,
        minutes: Math.max(1, Math.ceil(words / 200)),
      };
    });
    setWordStats(computed);
    setLoading(false);
  }

  useEffect(() => {
    fetchStories();
  }, []);

  async function executeCreate() {
    if (!title.trim() || !customPin.trim() || creating) return;
    setCreating(true);

    const parsedTags = tagsInput
      .split(',')
      .map((t) => t.trim().toLowerCase().replace(/^#/, ''))
      .filter(Boolean);

    const { data: story, error } = await supabase
      .from('stories')
      .insert({
        title: title.trim(),
        synopsis: synopsis.trim(),
        author_pin: customPin.trim(),
        author_id: user?.id || null,
        author_username: user?.username || null,
        visibility: initialVisibility,
        tags: parsedTags,
      })
      .select()
      .single();

    if (!error && story) {
      await supabase.from('story_nodes').insert({
        story_id: story.id,
        title: 'Babak Pembuka',
        content: 'Tuliskan paragraf pembuka cerita di sini...',
        mood: 'paper',
        pos_x: 250,
        pos_y: 120,
        is_start: true,
        is_ending: false,
      });

      markStoryUnlocked(story.id, 'studio');
      setTitle('');
      setSynopsis('');
      setTagsInput('');
      setCustomPin('');
      router.push(`/studio/${story.id}`);
    }
    setCreating(false);
  }

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !customPin.trim() || creating) return;

    if (!user) {
      setAuthModalOpen(true);
      return;
    }

    executeCreate();
  }

  async function executeDelete(id: string) {
    await supabase.from('stories').delete().eq('id', id);
    fetchStories();
  }

  async function executeVisibilityChange(id: string, nextVisibility: StoryVisibility) {
    await supabase.from('stories').update({ visibility: nextVisibility }).eq('id', id);
    fetchStories();
  }

  const allTags = useMemo(() => {
    const set = new Set<string>();
    stories.forEach((s) => {
      if (activeTab === 'public' && (s.visibility || 'public') === 'draft') return;
      if (activeTab === 'mine' && (!user || s.author_id !== user.id)) return;
      (s.tags || []).forEach((t) => set.add(t));
    });
    return Array.from(set).slice(0, 12);
  }, [stories, activeTab, user]);

  const visibleStories = useMemo(() => {
    const keyword = searchQuery.trim().toLowerCase();

    return stories.filter((s) => {
      const vis = s.visibility || 'public';

      if (activeTab === 'public') {
        if (vis === 'draft') return false;
      } else {
        if (!user || s.author_id !== user.id) return false;
      }

      if (selectedTag && !(s.tags || []).includes(selectedTag)) {
        return false;
      }

      if (!keyword) return true;
      const inTitle = s.title.toLowerCase().includes(keyword);
      const inSynopsis = (s.synopsis || '').toLowerCase().includes(keyword);
      const inAuthor = (s.author_username || '').toLowerCase().includes(keyword);
      const inTags = (s.tags || []).some((t) => t.toLowerCase().includes(keyword));
      return inTitle || inSynopsis || inAuthor || inTags;
    });
  }, [stories, activeTab, searchQuery, selectedTag, user]);

  const publicCount = useMemo(
    () => stories.filter((s) => (s.visibility || 'public') !== 'draft').length,
    [stories]
  );

  const myCount = useMemo(
    () => (user ? stories.filter((s) => s.author_id === user.id).length : 0),
    [stories, user]
  );

  return (
    <main className="min-h-screen bg-[#FAF9F6] text-[#1C1917]">
      <header className="border-b border-[#E5E2DC] bg-[#FAF9F6]">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Feather className="w-4 h-4 text-[#8C3B2B]" />
            <span className="font-serif text-xl font-medium tracking-tight">KalaNaskah</span>
          </div>

          <div className="flex items-center gap-3">
            {user ? (
              <>
                <span className="text-xs font-mono px-2.5 py-1 bg-white border border-[#E5E2DC] rounded flex items-center gap-1.5">
                  <User className="w-3 h-3 text-[#8C3B2B]" />@{user.username}
                </span>
                <button
                  onClick={() => {
                    logout();
                    setActiveTab('public');
                  }}
                  className="text-xs text-[#57534E] hover:text-[#8C3B2B] flex items-center gap-1"
                  title="Keluar akun"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Keluar
                </button>
              </>
            ) : (
              <button
                onClick={() => setAuthModalOpen(true)}
                className="px-3 py-1.5 border border-[#E5E2DC] bg-white text-xs font-medium rounded hover:border-[#1C1917]"
              >
                Masuk / Daftar Penulis
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-6 py-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 border-b border-[#E5E2DC]">
          <div>
            <p className="text-xs font-mono uppercase tracking-widest text-[#8C3B2B] mb-2">
              Meja Kerja Penulis
            </p>
            <h1 className="font-serif text-3xl md:text-4xl font-medium tracking-tight">
              Tenun cabang cerita dan dunia dalam satu ruang.
            </h1>
          </div>
          <p className="text-xs text-[#78716C]">
            Katalog Publik: <strong className="text-[#1C1917]">{publicCount}</strong>
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 pt-10">
          {/* Form Naskah Baru */}
          <section className="lg:col-span-5">
            <div className="bg-white border border-[#E5E2DC] rounded-lg p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-serif text-xl font-medium">Mulai Naskah Baru</h2>
                <span className="text-xs font-mono text-[#78716C]">00</span>
              </div>

              {!user && (
                <div className="mb-4 p-3 bg-[#FAF9F6] border border-[#E5E2DC] rounded text-xs text-[#57534E] flex items-center justify-between gap-2">
                  <span>Masuk akun penulis untuk membuat & menyimpan draf.</span>
                  <button
                    type="button"
                    onClick={() => setAuthModalOpen(true)}
                    className="text-[#8C3B2B] font-medium underline shrink-0"
                  >
                    Masuk
                  </button>
                </div>
              )}

              <form onSubmit={handleCreate} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#57534E] mb-1.5">
                    Judul Cerita
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Contoh: Kaset Pita di Laci Meja"
                    required
                    className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#E5E2DC] rounded focus:outline-none focus:border-[#1C1917]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#57534E] mb-1.5">
                    Premis atau Sinopsis Singkat
                  </label>
                  <textarea
                    rows={3}
                    value={synopsis}
                    onChange={(e) => setSynopsis(e.target.value)}
                    placeholder="Tuliskan gambaran singkat konflik atau suasana cerita..."
                    className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#E5E2DC] rounded focus:outline-none focus:border-[#1C1917] resize-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#57534E] mb-1.5">
                    Tag Genre / Trope (Pisahkan dengan koma)
                  </label>
                  <input
                    type="text"
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                    placeholder="Contoh: angst, mystery, hurt-comfort"
                    className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#E5E2DC] rounded focus:outline-none focus:border-[#1C1917]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#57534E] mb-1.5">
                    Visibilitas Awal Naskah
                  </label>
                  <select
                    value={initialVisibility}
                    onChange={(e) =>
                      setInitialVisibility(e.target.value as StoryVisibility)
                    }
                    className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#E5E2DC] rounded focus:outline-none focus:border-[#1C1917]"
                  >
                    <option value="public">Publik (Bebas dibaca pengunjung)</option>
                    <option value="private">Privat (Bacaan terkunci PIN)</option>
                    <option value="draft">Draf (Tersembunyi, hanya akunmu)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#57534E] mb-1.5">
                    Buat PIN Naskah (Studio, Privat, & Hapus)
                  </label>
                  <input
                    type="password"
                    value={customPin}
                    onChange={(e) => setCustomPin(e.target.value)}
                    placeholder="Sandi keamanan naskah ini"
                    required
                    className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#E5E2DC] rounded focus:outline-none focus:border-[#1C1917]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={creating || !title.trim() || !customPin.trim()}
                  className="w-full py-2.5 px-4 bg-[#1C1917] text-[#FAF9F6] text-xs font-medium tracking-wide rounded hover:bg-[#8C3B2B] transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {creating ? 'Menyiapkan Kanvas...' : 'Buat Naskah & Buka Studio'}
                </button>
              </form>
            </div>
          </section>

          {/* Katalog, Pencarian, & Tag */}
          <section className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('public');
                    setSelectedTag(null);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded border transition-colors ${
                    activeTab === 'public'
                      ? 'bg-[#1C1917] text-[#FAF9F6] border-[#1C1917]'
                      : 'bg-white text-[#57534E] border-[#E5E2DC] hover:border-[#1C1917]'
                  }`}
                >
                  Katalog Publik ({publicCount})
                </button>
                {user && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('mine');
                      setSelectedTag(null);
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded border transition-colors ${
                      activeTab === 'mine'
                        ? 'bg-[#1C1917] text-[#FAF9F6] border-[#1C1917]'
                        : 'bg-white text-[#57534E] border-[#E5E2DC] hover:border-[#1C1917]'
                    }`}
                  >
                    Naskah Saya & Draf ({myCount})
                  </button>
                )}
              </div>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari judul, kata kunci sinopsis, tag, atau penulis..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#E5E2DC] rounded-lg focus:outline-none focus:border-[#1C1917]"
              />
            </div>

            {/* Filter Tag Klik */}
            {allTags.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap">
                <Tag className="w-3.5 h-3.5 text-[#78716C] mr-1" />
                {selectedTag && (
                  <button
                    type="button"
                    onClick={() => setSelectedTag(null)}
                    className="px-2 py-0.5 text-[11px] font-mono bg-[#8C3B2B] text-[#FAF9F6] rounded"
                  >
                    × Semua
                  </button>
                )}
                {allTags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setSelectedTag(selectedTag === tag ? null : tag)}
                    className={`px-2 py-0.5 text-[11px] font-mono rounded border transition-colors ${
                      selectedTag === tag
                        ? 'bg-[#1C1917] text-[#FAF9F6] border-[#1C1917]'
                        : 'bg-white text-[#57534E] border-[#E5E2DC] hover:border-[#1C1917]'
                    }`}
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            )}

            {loading ? (
              <div className="p-8 border border-dashed border-[#E5E2DC] rounded-lg text-center text-xs text-[#78716C]">
                Memuat arsip naskah...
              </div>
            ) : visibleStories.length === 0 ? (
              <div className="p-8 border border-dashed border-[#E5E2DC] rounded-lg text-center text-xs text-[#78716C]">
                {searchQuery.trim() || selectedTag
                  ? 'Tidak ada naskah yang cocok dengan filter pencarian.'
                  : activeTab === 'mine'
                  ? 'Kamu belum memiliki naskah atau draf tersimpan.'
                  : 'Belum ada naskah publik di katalog.'}
              </div>
            ) : (
              visibleStories.map((story) => {
                const vis = story.visibility || 'public';
                const stats = wordStats[story.id] || { words: 0, minutes: 1 };
                return (
                  <article
                    key={story.id}
                    className="bg-white border border-[#E5E2DC] rounded-lg p-5 space-y-3 hover:border-[#1C1917] transition-colors"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-serif text-lg font-medium text-[#1C1917]">
                            {story.title}
                          </h3>

                          {vis === 'private' && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-mono uppercase bg-[#8C3B2B]/10 text-[#8C3B2B] rounded">
                              <Lock className="w-2.5 h-2.5" />
                              Privat
                            </span>
                          )}
                          {vis === 'draft' && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-mono uppercase bg-[#1C1917]/10 text-[#1C1917] rounded">
                              <EyeOff className="w-2.5 h-2.5" />
                              Draf
                            </span>
                          )}
                          {vis === 'public' && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-mono uppercase bg-[#FAF9F6] border border-[#E5E2DC] text-[#57534E] rounded">
                              <Globe className="w-2.5 h-2.5" />
                              Publik
                            </span>
                          )}
                        </div>

                        {story.author_username && (
                          <p className="text-[11px] font-mono text-[#78716C]">
                            oleh @{story.author_username}
                          </p>
                        )}

                        <p className="text-xs text-[#57534E] line-clamp-2 leading-relaxed">
                          {story.synopsis || 'Tidak ada sinopsis.'}
                        </p>

                        {/* Tag Naskah */}
                        {story.tags && story.tags.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {story.tags.map((t) => (
                              <button
                                key={t}
                                type="button"
                                onClick={() => setSelectedTag(t)}
                                className="text-[10px] font-mono px-1.5 py-0.5 bg-[#FAF9F6] border border-[#E5E2DC] text-[#57534E] rounded hover:border-[#1C1917]"
                              >
                                #{t}
                              </button>
                            ))}
                          </div>
                        )}

                        {/* Statistik Waktu Baca, Kata, Pembaca, & Kudos */}
                        <div className="flex items-center gap-3 pt-1 text-[11px] font-mono text-[#78716C] flex-wrap">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />~{stats.minutes} mnt ({stats.words} kata)
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Eye className="w-3 h-3" />
                            {story.read_count ?? 0}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[#8C3B2B]">
                            <Heart className="w-3 h-3" />
                            {story.kudos_count ?? 0}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <Link
                          href={`/read/${story.id}`}
                          className="px-3 py-1.5 bg-[#8C3B2B] text-[#FAF9F6] text-xs font-medium rounded flex items-center gap-1.5 hover:opacity-90"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          Baca
                        </Link>
                        <Link
                          href={`/studio/${story.id}`}
                          className="px-3 py-1.5 border border-[#E5E2DC] bg-[#FAF9F6] text-xs font-medium rounded hover:border-[#1C1917]"
                        >
                          Studio
                        </Link>
                        <button
                          onClick={() => setDeleteTarget(story)}
                          title="Hapus naskah (Wajib PIN)"
                          className="p-1.5 text-[#78716C] hover:text-[#8C3B2B] rounded border border-transparent hover:border-[#E5E2DC]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-[#E5E2DC]/60 flex items-center justify-between text-[11px]">
                      <span className="text-[#78716C]">Status Naskah:</span>
                      <select
                        value={vis}
                        onChange={(e) => {
                          const nextVal = e.target.value as StoryVisibility;
                          if (nextVal !== vis) {
                            setVisibilityTarget({ story, nextVisibility: nextVal });
                          }
                        }}
                        className="px-2 py-1 bg-[#FAF9F6] border border-[#E5E2DC] rounded text-[#1C1917] focus:outline-none focus:border-[#1C1917]"
                      >
                        <option value="public">Publik</option>
                        <option value="private">Privat (Kunci PIN)</option>
                        <option value="draft">Draf (Sembunyikan)</option>
                      </select>
                    </div>
                  </article>
                );
              })
            )}
          </section>
        </div>
      </div>

      {authModalOpen && (
        <AuthorAuthModal
          onClose={() => setAuthModalOpen(false)}
          onSuccess={() => {
            if (title.trim() && customPin.trim()) {
              executeCreate();
            }
          }}
        />
      )}

      {deleteTarget && (
        <AuthorPinGate
          storyId={deleteTarget.id}
          expectedPin={deleteTarget.author_pin}
          purpose="delete"
          onSuccess={() => {
            const idToDelete = deleteTarget.id;
            setDeleteTarget(null);
            executeDelete(idToDelete);
          }}
          onCancel={() => setDeleteTarget(null)}
        />
      )}

      {visibilityTarget && (
        <AuthorPinGate
          storyId={visibilityTarget.story.id}
          expectedPin={visibilityTarget.story.author_pin}
          purpose="visibility"
          onSuccess={() => {
            const { story, nextVisibility } = visibilityTarget;
            setVisibilityTarget(null);
            executeVisibilityChange(story.id, nextVisibility);
          }}
          onCancel={() => setVisibilityTarget(null)}
        />
      )}
    </main>
  );
}