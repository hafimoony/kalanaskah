'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  supabase,
  Story,
  StoryNode,
  NodeChoice,
  WorldEntry,
  StoryMood,
  ChoiceCondition,
} from '@/lib/supabase';
import { useReaderStore } from '@/lib/readerStore';
import { useAuthStore } from '@/lib/authStore';
import AuthorPinGate, { isStoryUnlocked } from '@/components/auth/AuthorPinGate';
import AuthorAuthModal from '@/components/auth/AuthorAuthModal';
import {
  ArrowLeft,
  RotateCcw,
  Backpack,
  User,
  KeyRound,
  Lock,
  X,
  PenTool,
  EyeOff,
} from 'lucide-react';

const MOOD_STYLES: Record<
  StoryMood,
  { bg: string; text: string; muted: string; border: string; card: string }
> = {
  paper: {
    bg: 'bg-[#FAF9F6]',
    text: 'text-[#1C1917]',
    muted: 'text-[#57534E]',
    border: 'border-[#E5E2DC]',
    card: 'bg-white',
  },
  sepia: {
    bg: 'bg-[#F3ECE0]',
    text: 'text-[#2C221E]',
    muted: 'text-[#6B5B51]',
    border: 'border-[#DFD4C3]',
    card: 'bg-[#FAF5EC]',
  },
  dusk: {
    bg: 'bg-[#23262E]',
    text: 'text-[#ECEEF2]',
    muted: 'text-[#9CA3AF]',
    border: 'border-[#353A46]',
    card: 'bg-[#2B2F3A]',
  },
  noir: {
    bg: 'bg-[#121211]',
    text: 'text-[#E7E5E4]',
    muted: 'text-[#8C8881]',
    border: 'border-[#292826]',
    card: 'bg-[#1A1918]',
  },
};

export default function ReadPage() {
  const params = useParams();
  const storyId = params.id as string;
  const { user } = useAuthStore();

  const [story, setStory] = useState<Story | null>(null);
  const [entries, setEntries] = useState<WorldEntry[]>([]);
  const [nodes, setNodes] = useState<StoryNode[]>([]);
  const [choices, setChoices] = useState<NodeChoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [privateUnlocked, setPrivateUnlocked] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const {
    currentNodeId,
    inventory,
    affinities,
    initSession,
    canChoose,
    makeChoice,
  } = useReaderStore();

  useEffect(() => {
    async function loadStory() {
      if (!storyId) return;
      setLoading(true);

      const [storyRes, entriesRes, nodesRes, choicesRes] = await Promise.all([
        supabase.from('stories').select('*').eq('id', storyId).single(),
        supabase.from('world_entries').select('*').eq('story_id', storyId),
        supabase.from('story_nodes').select('*').eq('story_id', storyId),
        supabase.from('node_choices').select('*').eq('story_id', storyId),
      ]);

      const fetchedStory = storyRes.data as Story | null;
      const fetchedNodes = nodesRes.data || [];
      const fetchedEntries = entriesRes.data || [];

      if (fetchedStory) {
        setStory(fetchedStory);
        if (fetchedStory.visibility === 'private') {
          setPrivateUnlocked(
            isStoryUnlocked(storyId, fetchedStory.author_pin, 'read_private')
          );
        } else {
          setPrivateUnlocked(true);
        }
      }

      setEntries(fetchedEntries);
      setNodes(fetchedNodes);
      setChoices(choicesRes.data || []);

      const startNode =
        fetchedNodes.find((n) => n.is_start) || fetchedNodes[0] || null;
      if (startNode) {
        initSession(storyId, startNode.id, fetchedEntries, false);
      }

      setLoading(false);
    }

    loadStory();
  }, [storyId, initSession]);

  function handleRestart() {
    const startNode = nodes.find((n) => n.is_start) || nodes[0];
    if (startNode) {
      initSession(storyId, startNode.id, entries, true);
    }
  }

  function describeCondition(cond: ChoiceCondition): string {
    const target = entries.find((e) => e.id === cond.target_id);
    const name = target?.name || 'Entitas';
    if (cond.type === 'item') {
      return cond.operator === 'has' ? `Perlu: ${name}` : `Tanpa: ${name}`;
    }
    return `${name} ${cond.operator} ${cond.value}`;
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center text-sm text-[#78716C]">
        Membuka lembaran naskah...
      </div>
    );
  }

  // Proteksi Naskah Draf: hanya bisa diakses jika login sebagai pemilik akun naskah
  if (story?.visibility === 'draft') {
    const isOwner = Boolean(user && story.author_id && user.id === story.author_id);
    if (!isOwner) {
      return (
        <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center px-6">
          <div className="w-full max-w-sm bg-white border border-[#E5E2DC] rounded-lg p-6 space-y-4">
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#8C3B2B]">
              <EyeOff className="w-3.5 h-3.5" />
              Naskah Draf
            </div>
            <h1 className="font-serif text-2xl font-medium text-[#1C1917]">
              Bacaan Belum Dipublikasikan
            </h1>
            <p className="text-xs text-[#57534E] leading-relaxed">
              Naskah ini masih berstatus draf dan hanya dapat dibuka oleh penulisnya.
            </p>
            <div className="flex items-center gap-2 pt-1">
              <button
                onClick={() => setAuthModalOpen(true)}
                className="flex-1 py-2 bg-[#1C1917] text-[#FAF9F6] text-xs font-medium rounded hover:bg-[#8C3B2B]"
              >
                Masuk Akun Penulis
              </button>
              <Link
                href="/"
                className="px-3 py-2 border border-[#E5E2DC] text-xs text-[#57534E] rounded hover:border-[#1C1917]"
              >
                Katalog
              </Link>
            </div>
          </div>

          {authModalOpen && <AuthorAuthModal onClose={() => setAuthModalOpen(false)} />}
        </div>
      );
    }
  }

  // Proteksi Naskah Privat: wajib masukkan PIN bacaan
  if (story?.visibility === 'private' && !privateUnlocked) {
    return (
      <AuthorPinGate
        isFullPage
        storyId={storyId}
        expectedPin={story.author_pin}
        purpose="read_private"
        onSuccess={() => setPrivateUnlocked(true)}
      />
    );
  }

  const activeNode = nodes.find((n) => n.id === currentNodeId) || null;
  const theme = MOOD_STYLES[activeNode?.mood || 'paper'];
  const currentChoices = choices.filter(
    (c) => c.source_node_id === activeNode?.id
  );

  const characters = entries.filter((e) => e.type === 'character');
  const ownedItems = entries.filter(
    (e) => e.type === 'item' && inventory.includes(e.id)
  );

  return (
    <div
      className={`min-h-screen transition-colors duration-500 ${theme.bg} ${theme.text} flex flex-col`}
    >
      <header
        className={`h-14 px-6 border-b ${theme.border} flex items-center justify-between sticky top-0 backdrop-blur-sm z-10`}
      >
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className={`${theme.muted} hover:opacity-80 transition-opacity`}
            aria-label="Kembali ke beranda"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <span className="font-serif text-base font-medium truncate max-w-[200px] sm:max-w-md">
            {story?.title}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setDrawerOpen(true)}
            className={`px-3 py-1.5 text-xs font-medium border ${theme.border} rounded flex items-center gap-1.5 hover:opacity-80`}
          >
            <Backpack className="w-3.5 h-3.5 text-[#8C3B2B]" />
            <span>Status</span>
            {(ownedItems.length > 0 || characters.length > 0) && (
              <span className="font-mono text-[11px] opacity-70">
                ({ownedItems.length})
              </span>
            )}
          </button>

          <button
            onClick={handleRestart}
            className={`p-1.5 border ${theme.border} rounded ${theme.muted} hover:opacity-80`}
            title="Ulangi dari awal"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <Link
            href={`/studio/${storyId}`}
            className={`p-1.5 border ${theme.border} rounded ${theme.muted} hover:opacity-80`}
            title="Kembali ke Studio"
          >
            <PenTool className="w-3.5 h-3.5" />
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-prose w-full mx-auto px-6 py-14 sm:py-20 flex flex-col justify-between">
        {!activeNode ? (
          <div className="space-y-4">
            <p className={`text-sm ${theme.muted}`}>
              Naskah ini belum memiliki adegan pembuka.
            </p>
            <Link
              href={`/studio/${storyId}`}
              className="inline-block px-4 py-2 bg-[#8C3B2B] text-[#FAF9F6] text-xs font-medium rounded"
            >
              Buka Studio
            </Link>
          </div>
        ) : (
          <article className="space-y-10">
            <header className="space-y-2">
              <div
                className={`text-[11px] font-mono uppercase tracking-widest ${theme.muted}`}
              >
                {activeNode.mood}
              </div>
              <h1 className="font-serif text-3xl sm:text-4xl font-medium leading-tight">
                {activeNode.title}
              </h1>
            </header>

            <div className="font-serif text-lg sm:text-[19px] leading-relaxed whitespace-pre-line">
              {activeNode.content}
            </div>

            <footer className={`pt-8 border-t ${theme.border} space-y-3`}>
              {currentChoices.length === 0 ? (
                <div className="space-y-4">
                  <div
                    className={`text-xs font-mono uppercase tracking-widest ${theme.muted}`}
                  >
                    Akhir Jalur Cerita
                  </div>
                  <button
                    onClick={handleRestart}
                    className="px-4 py-2 bg-[#8C3B2B] text-[#FAF9F6] text-xs font-medium rounded inline-flex items-center gap-1.5 hover:opacity-90"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Baca Ulang Naskah
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {currentChoices.map((choice) => {
                    const unlocked = canChoose(choice.conditions || []);
                    return (
                      <button
                        key={choice.id}
                        disabled={!unlocked}
                        onClick={() =>
                          makeChoice(choice.target_node_id, choice.effects || [])
                        }
                        className={`w-full text-left px-4 py-3.5 rounded border transition-all flex items-center justify-between gap-3 ${
                          unlocked
                            ? `${theme.card} ${theme.border} hover:border-[#8C3B2B] cursor-pointer`
                            : `opacity-50 ${theme.border} cursor-not-allowed`
                        }`}
                      >
                        <span className="font-serif text-base">
                          {choice.label}
                        </span>

                        {!unlocked && choice.conditions?.length > 0 && (
                          <span className="text-[11px] font-mono flex items-center gap-1 shrink-0 text-[#8C3B2B]">
                            <Lock className="w-3 h-3" />
                            {choice.conditions
                              .map(describeCondition)
                              .join(', ')}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </footer>
          </article>
        )}
      </main>

      {drawerOpen && (
        <div className="fixed inset-0 z-30 flex justify-end bg-black/30">
          <div className="w-80 bg-[#FAF9F6] text-[#1C1917] h-full border-l border-[#E5E2DC] flex flex-col">
            <div className="p-4 border-b border-[#E5E2DC] flex items-center justify-between">
              <span className="font-serif text-lg font-medium">
                Catatan Perjalanan
              </span>
              <button
                onClick={() => setDrawerOpen(false)}
                className="text-[#57534E] hover:text-[#1C1917]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-6 text-sm">
              <section className="space-y-2.5">
                <div className="text-xs font-mono uppercase tracking-wider text-[#78716C]">
                  Relasi Tokoh
                </div>
                {characters.length === 0 ? (
                  <p className="text-xs text-[#78716C]">
                    Tidak ada tokoh tercatat.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {characters.map((char) => {
                      const score = affinities[char.id] ?? 0;
                      return (
                        <div
                          key={char.id}
                          className="p-2.5 bg-white border border-[#E5E2DC] rounded flex items-center justify-between"
                        >
                          <div className="flex items-center gap-2">
                            <User className="w-3.5 h-3.5 text-[#8C3B2B]" />
                            <span className="font-medium">{char.name}</span>
                          </div>
                          <span className="font-mono text-xs px-2 py-0.5 bg-[#FAF9F6] border border-[#E5E2DC] rounded">
                            {score >= 0 ? `+${score}` : score}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              <section className="space-y-2.5">
                <div className="text-xs font-mono uppercase tracking-wider text-[#78716C]">
                  Barang Bawaan ({ownedItems.length})
                </div>
                {ownedItems.length === 0 ? (
                  <p className="text-xs text-[#78716C]">Tas masih kosong.</p>
                ) : (
                  <div className="space-y-2">
                    {ownedItems.map((item) => (
                      <div
                        key={item.id}
                        className="p-2.5 bg-white border border-[#E5E2DC] rounded space-y-0.5"
                      >
                        <div className="flex items-center gap-2 font-medium">
                          <KeyRound className="w-3.5 h-3.5 text-[#1E3A5F]" />
                          <span>{item.name}</span>
                        </div>
                        {item.description && (
                          <p className="text-xs text-[#57534E]">
                            {item.description}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}