'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase, Story } from '@/lib/supabase';
import AuthorPinGate, {
  isStoryUnlocked,
  markStoryUnlocked,
} from '@/components/auth/AuthorPinGate';
import { BookOpen, Feather, Plus, Trash2 } from 'lucide-react';

export default function HomePage() {
  const router = useRouter();
  const [stories, setStories] = useState<Story[]>([]);
  const [title, setTitle] = useState('');
  const [synopsis, setSynopsis] = useState('');
  const [customPin, setCustomPin] = useState('');
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Story | null>(null);

  async function fetchStories() {
    setLoading(true);
    const { data } = await supabase
      .from('stories')
      .select('*')
      .order('created_at', { ascending: false });
    setStories(data || []);
    setLoading(false);
  }

  useEffect(() => {
    fetchStories();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !customPin.trim() || creating) return;
    setCreating(true);

    const { data: story, error } = await supabase
      .from('stories')
      .insert({
        title: title.trim(),
        synopsis: synopsis.trim(),
        author_pin: customPin.trim(),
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
      });

      markStoryUnlocked(story.id);
      setTitle('');
      setSynopsis('');
      setCustomPin('');
      router.push(`/studio/${story.id}`);
    }
    setCreating(false);
  }

  async function executeDelete(id: string) {
    await supabase.from('stories').delete().eq('id', id);
    fetchStories();
  }

  function handleDelete(story: Story) {
    if (!isStoryUnlocked(story.id, story.author_pin)) {
      setDeleteTarget(story);
      return;
    }

    executeDelete(story.id);
  }

  return (
    <main className="min-h-screen bg-[#FAF9F6] text-[#1C1917]">
      <header className="border-b border-[#E5E2DC] bg-[#FAF9F6]">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Feather className="w-4 h-4 text-[#8C3B2B]" />
            <span className="font-serif text-xl font-medium tracking-tight">KalaNaskah</span>
          </div>
          <span className="text-xs font-mono uppercase tracking-wider text-[#78716C]">
            Arsip & Studio Alur
          </span>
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
            Total Naskah: <strong className="text-[#1C1917]">{stories.length}</strong>
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 pt-10">
          <section className="lg:col-span-5">
            <div className="bg-white border border-[#E5E2DC] rounded-lg p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-serif text-xl font-medium">Mulai Naskah Baru</h2>
                <span className="text-xs font-mono text-[#78716C]">00</span>
              </div>

              <form onSubmit={handleCreate} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#57534E] mb-1.5">
                    Judul Cerita
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Contoh: Hujan di Selasar Fakultas"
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
                    Buat PIN Studio (Kustom Penulis)
                  </label>
                  <input
                    type="password"
                    value={customPin}
                    onChange={(e) => setCustomPin(e.target.value)}
                    placeholder="Sandi untuk membuka Studio & hapus naskah"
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

          <section className="lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between mb-2">
              <h2 className="font-serif text-xl font-medium">Katalog Naskah</h2>
              <span className="text-xs font-mono text-[#78716C]">Arsip Aktif</span>
            </div>

            {loading ? (
              <div className="p-8 border border-dashed border-[#E5E2DC] rounded-lg text-center text-xs text-[#78716C]">
                Memuat arsip naskah...
              </div>
            ) : stories.length === 0 ? (
              <div className="p-8 border border-dashed border-[#E5E2DC] rounded-lg text-center text-xs text-[#78716C]">
                Belum ada naskah tersimpan. Buat naskah pertamamu di panel kiri.
              </div>
            ) : (
              stories.map((story) => (
                <article
                  key={story.id}
                  className="bg-white border border-[#E5E2DC] rounded-lg p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-[#1C1917] transition-colors"
                >
                  <div className="space-y-1 min-w-0">
                    <h3 className="font-serif text-lg font-medium text-[#1C1917] truncate">
                      {story.title}
                    </h3>
                    <p className="text-xs text-[#57534E] line-clamp-2 leading-relaxed">
                      {story.synopsis || 'Tidak ada sinopsis.'}
                    </p>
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
                      onClick={() => handleDelete(story)}
                      title="Hapus naskah"
                      className="p-1.5 text-[#78716C] hover:text-[#8C3B2B] rounded border border-transparent hover:border-[#E5E2DC]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </article>
              ))
            )}
          </section>
        </div>
      </div>

      {deleteTarget && (
        <AuthorPinGate
          storyId={deleteTarget.id}
          expectedPin={deleteTarget.author_pin}
          onSuccess={() => {
            const idToDelete = deleteTarget.id;
            setDeleteTarget(null);
            executeDelete(idToDelete);
          }}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </main>
  );
}