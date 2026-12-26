'use client';

import { useEffect, useRef, useState } from 'react';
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
import { useReaderStore, FontScale } from '@/lib/readerStore';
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
  Undo2,
  Heart,
  Trophy,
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

const FONT_SCALES: FontScale[] = ['sm', 'base', 'lg', 'xl'];

const FONT_CLASSES: Record<FontScale, string> = {
  sm: 'text-base leading-relaxed',
  base: 'text-lg sm:text-[19px] leading-relaxed',
  lg: 'text-xl sm:text-[21px] leading-relaxed',
  xl: 'text-2xl leading-relaxed',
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
  const [hasGivenKudos, setHasGivenKudos] = useState(false);

  const [privateUnlocked, setPrivateUnlocked] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const viewCountedRef = useRef(false);

  const {
    currentNodeId,
    inventory,
    affinities,
    history,
    unlockedEndings,
    fontSize,
    setFontSize,
    initSession,
    canChoose,
    makeChoice,
    undoChoice,
    recordEnding,
  } = useReaderStore();

  useEffect(() => {
    if (typeof window !== 'undefined' && storyId) {
      setHasGivenKudos(localStorage.getItem(`kalanaskah_kudos_${storyId}`) === 'true');
    }
  }, [storyId]);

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

        if (!viewCountedRef.current) {
          viewCountedRef.current = true;
          const nextReads = (fetchedStory.read_count ?? 0) + 1;
          supabase
            .from('stories')
            .update({ read_count: nextReads })
            .eq('id', storyId)
            .then(() => {
              setStory((prev) => (prev ? { ...prev, read_count: nextReads } : prev));
            });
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

  const activeNode = nodes.find((n) => n.id === currentNodeId) || null;
  const currentChoices = choices.filter(
    (c) => c.source_node_id === activeNode?.id
  );
  const isAtEnding = Boolean(
    activeNode && (activeNode.is_ending || currentChoices.length === 0)
  );

  // Otomatis catat pencapaian Ending saat pembaca tiba di akhir jalur
  useEffect(() => {
    if (activeNode && isAtEnding) {
      recordEnding(activeNode.id);
    }
  }, [activeNode, isAtEnding, recordEnding]);

  async function handleGiveKudos() {
    if (!story || hasGivenKudos) return;
    setHasGivenKudos(true);
    localStorage.setItem(`kalanaskah_kudos_${storyId}`, 'true');

    const nextKudos = (story.kudos_count ?? 0) + 1;
    setStory({ ...story, kudos_count: nextKudos });
    await supabase
      .from('stories')
      .update({ kudos_count: nextKudos })
      .eq('id', storyId);
  }

  function handleRestart() {
    const startNode = nodes.find((n) => n.is_start) || nodes[0];
    if (startNode) {
      initSession(storyId, startNode.id, entries, true);
    }
  }

  function adjustFont(step: -1 | 1) {
    const idx = FONT_SCALES.indexOf(fontSize);
    const nextIdx = Math.min(FONT_SCALES.length - 1, Math.max(0, idx + step));
    setFontSize(FONT_SCALES[nextIdx]);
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

  const theme = MOOD_STYLES[activeNode?.mood || 'paper'];
  const characters = entries.filter((e) => e.type === 'character');
  const ownedItems = entries.filter(
    (e) => e.type === 'item' && inventory.includes(e.id)
  );

  // Semua node yang merupakan akhir cerita (ditandai is_ending atau tidak punya pilihan keluar)
  const allEndingNodes = nodes.filter(
    (n) => n.is_ending || !choices.some((c) => c.source_node_id === n.id)
  );

  return (
    <div
      className={`min-h-screen transition-colors duration-500 ${theme.bg} ${theme.text} flex flex-col`}
    >
      <header
        className={`h-14 px-4 sm:px-6 border-b ${theme.border} flex items-center justify-between gap-2 sticky top-0 backdrop-blur-sm z-10`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href="/"
            className={`${theme.muted} hover:opacity-80 transition-opacity shrink-0`}
            aria-label="Kembali ke beranda"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <span className="font-serif text-base font-medium truncate">
            {story?.title}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Pengatur Ukuran Huruf */}
          <div className={`hidden sm:flex items-center border ${theme.border} rounded overflow-hidden`}>
            <button
              onClick={() => adjustFont(-1)}
              disabled={fontSize === 'sm'}
              className={`px-2 py-1 text-[11px] font-mono ${theme.muted} hover:opacity-80 disabled:opacity-30`}
              title="Perkecil huruf"
            >
              A-
            </button>
            <button
              onClick={() => adjustFont(1)}
              disabled={fontSize === 'xl'}
              className={`px-2 py-1 text-[11px] font-mono border-l ${theme.border} ${theme.muted} hover:opacity-80 disabled:opacity-30`}
              title="Perbesar huruf"
            >
              A+
            </button>
          </div>

          {/* Tombol Undo / Mundur 1 Langkah */}
          <button
            onClick={undoChoice}
            disabled={history.length === 0}
            className={`p-1.5 border ${theme.border} rounded ${theme.muted} hover:opacity-80 disabled:opacity-30`}
            title="Mundur 1 langkah"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>

          {/* Laci Status & Galeri Ending */}
          <button
            onClick={() => setDrawerOpen(true)}
            className={`px-2.5 py-1.5 text-xs font-medium border ${theme.border} rounded flex items-center gap-1.5 hover:opacity-80`}
          >
            <Backpack className="w-3.5 h-3.5 text-[#8C3B2B]" />
            <span className="hidden sm:inline">Status</span>
            <span className="font-mono text-[11px] opacity-75">
              ({unlockedEndings.length}/{allEndingNodes.length})
            </span>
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
            title="Buka Studio"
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

            <div className={`font-serif whitespace-pre-line ${FONT_CLASSES[fontSize]}`}>
              {activeNode.content}
            </div>

            <footer className={`pt-8 border-t ${theme.border} space-y-4`}>
              {isAtEnding ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div
                      className={`text-xs font-mono uppercase tracking-widest ${theme.muted}`}
                    >
                      Akhir Jalur Cerita ({unlockedEndings.length}/{allEndingNodes.length} Ending Terbuka)
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 flex-wrap">
                    <button
                      onClick={handleGiveKudos}
                      disabled={hasGivenKudos}
                      className={`px-4 py-2 text-xs font-medium rounded inline-flex items-center gap-1.5 border transition-colors ${
                        hasGivenKudos
                          ? 'bg-[#8C3B2B]/15 border-[#8C3B2B] text-[#8C3B2B]'
                          : `${theme.card} ${theme.border} hover:border-[#8C3B2B]`
                      }`}
                    >
                      <Heart className={`w-3.5 h-3.5 ${hasGivenKudos ? 'fill-[#8C3B2B]' : ''}`} />
                      {hasGivenKudos ? 'Apresiasi Terkirim' : 'Beri Apresiasi'} (
                      {story?.kudos_count ?? 0})
                    </button>

                    <button
                      onClick={handleRestart}
                      className="px-4 py-2 bg-[#8C3B2B] text-[#FAF9F6] text-xs font-medium rounded inline-flex items-center gap-1.5 hover:opacity-90"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Cari Ending Lain
                    </button>

                    {history.length > 0 && (
                      <button
                        onClick={undoChoice}
                        className={`px-3 py-2 border ${theme.border} text-xs font-medium rounded inline-flex items-center gap-1.5 hover:border-[#8C3B2B]`}
                      >
                        <Undo2 className="w-3.5 h-3.5" />
                        Mundur 1 Pilihan
                      </button>
                    )}
                  </div>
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

      {/* Laci Status, Galeri Ending, & Ukuran Huruf */}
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
              {/* Ukuran Teks (Untuk Mobile & Desktop) */}
              <section className="space-y-2">
                <div className="text-xs font-mono uppercase tracking-wider text-[#78716C]">
                  Ukuran Huruf Bacaan
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {(['sm', 'base', 'lg', 'xl'] as FontScale[]).map((sz, i) => (
                    <button
                      key={sz}
                      onClick={() => setFontSize(sz)}
                      className={`py-1.5 text-xs font-mono rounded border ${
                        fontSize === sz
                          ? 'bg-[#1C1917] text-[#FAF9F6] border-[#1C1917]'
                          : 'bg-white text-[#57534E] border-[#E5E2DC]'
                      }`}
                    >
                      {['Kecil', 'Normal', 'Besar', 'Ekstra'][i]}
                    </button>
                  ))}
                </div>
              </section>

              {/* Galeri Ending */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between text-xs font-mono uppercase tracking-wider text-[#78716C]">
                  <span>Galeri Ending</span>
                  <span>
                    {unlockedEndings.length} / {allEndingNodes.length}
                  </span>
                </div>
                {allEndingNodes.length === 0 ? (
                  <p className="text-xs text-[#78716C]">Belum ada jalur akhir.</p>
                ) : (
                  <div className="space-y-1.5">
                    {allEndingNodes.map((endNode, index) => {
                      const isFound = unlockedEndings.includes(endNode.id);
                      return (
                        <div
                          key={endNode.id}
                          className={`p-2.5 rounded border flex items-center gap-2 text-xs ${
                            isFound
                              ? 'bg-white border-[#8C3B2B]/40 text-[#1C1917]'
                              : 'bg-[#FAF9F6] border-[#E5E2DC] text-[#78716C]'
                          }`}
                        >
                          <Trophy
                            className={`w-3.5 h-3.5 shrink-0 ${
                              isFound ? 'text-[#8C3B2B]' : 'opacity-40'
                            }`}
                          />
                          <span className="truncate font-medium">
                            {isFound
                              ? endNode.title
                              : `Akhir Rahasia #${index + 1} (???)`}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Relasi Karakter */}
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

              {/* Inventaris Barang */}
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