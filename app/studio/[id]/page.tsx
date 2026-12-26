'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  supabase,
  Story,
  StoryNode,
  NodeChoice,
  WorldEntry,
  StoryVisibility,
} from '@/lib/supabase';
import { useAuthStore } from '@/lib/authStore';
import LoreSidebar from '@/components/world/LoreSidebar';
import StoryCanvas from '@/components/canvas/StoryCanvas';
import NodeDrawer from '@/components/canvas/NodeDrawer';
import AuthorPinGate, { isStoryUnlocked } from '@/components/auth/AuthorPinGate';
import AuthorAuthModal from '@/components/auth/AuthorAuthModal';
import { ArrowLeft, Plus, BookOpen, EyeOff } from 'lucide-react';

export default function StudioPage() {
  const params = useParams();
  const storyId = params.id as string;
  const { user } = useAuthStore();

  const [story, setStory] = useState<Story | null>(null);
  const [entries, setEntries] = useState<WorldEntry[]>([]);
  const [nodes, setNodes] = useState<StoryNode[]>([]);
  const [choices, setChoices] = useState<NodeChoice[]>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [loadingStory, setLoadingStory] = useState(true);
  const [unlocked, setUnlocked] = useState(false);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [pendingVisibility, setPendingVisibility] = useState<StoryVisibility | null>(
    null
  );

  useEffect(() => {
    async function checkStoryAccess() {
      if (!storyId) return;
      setLoadingStory(true);

      const { data } = await supabase
        .from('stories')
        .select('*')
        .eq('id', storyId)
        .single();

      if (data) {
        setStory(data);
        setUnlocked(isStoryUnlocked(storyId, data.author_pin, 'studio'));
      }
      setLoadingStory(false);
    }

    checkStoryAccess();
  }, [storyId]);

  const fetchAll = useCallback(async () => {
    if (!storyId || !unlocked) return;

    const [entriesRes, nodesRes, choicesRes] = await Promise.all([
      supabase.from('world_entries').select('*').eq('story_id', storyId),
      supabase.from('story_nodes').select('*').eq('story_id', storyId),
      supabase.from('node_choices').select('*').eq('story_id', storyId),
    ]);

    setEntries(entriesRes.data || []);
    setNodes(nodesRes.data || []);
    setChoices(choicesRes.data || []);
  }, [storyId, unlocked]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  async function handleAddNode() {
    const offset = nodes.length * 40;
    const { data } = await supabase
      .from('story_nodes')
      .insert({
        story_id: storyId,
        title: `Adegan ${nodes.length + 1}`,
        content: 'Tuliskan kejadian di adegan ini.',
        mood: 'paper',
        pos_x: 180 + offset,
        pos_y: 180 + offset,
        is_start: nodes.length === 0,
      })
      .select()
      .single();

    await fetchAll();
    if (data) setSelectedNodeId(data.id);
  }

  async function executeVisibilityChange(nextVis: StoryVisibility) {
    const { data } = await supabase
      .from('stories')
      .update({ visibility: nextVis })
      .eq('id', storyId)
      .select()
      .single();

    if (data) setStory(data);
  }

  if (loadingStory) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center text-xs text-[#78716C]">
        Memeriksa akses naskah...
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
              Draf Terkunci
            </div>
            <h1 className="font-serif text-2xl font-medium text-[#1C1917]">
              Akses Khusus Pemilik Draf
            </h1>
            <p className="text-xs text-[#57534E] leading-relaxed">
              Masuk menggunakan akun penulis yang membuat draf ini untuk menyuntingnya.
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

  if (!unlocked) {
    return (
      <AuthorPinGate
        isFullPage
        storyId={storyId}
        expectedPin={story?.author_pin}
        purpose="studio"
        onSuccess={() => setUnlocked(true)}
      />
    );
  }

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) || null;
  const outgoingChoices = choices.filter((c) => c.source_node_id === selectedNodeId);
  const currentVisibility = story?.visibility || 'public';

  return (
    <div className="h-screen w-screen overflow-hidden flex">
      <LoreSidebar storyId={storyId} entries={entries} onRefresh={fetchAll} />

      <div className="flex-1 flex flex-col h-screen">
        <header className="h-14 border-b border-[#E5E2DC] bg-[#FAF9F6] px-5 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/" className="text-[#57534E] hover:text-[#1C1917]">
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <h1 className="font-serif text-lg font-medium truncate">
              {story?.title || 'Memuat naskah...'}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <select
              value={currentVisibility}
              onChange={(e) => {
                const nextVis = e.target.value as StoryVisibility;
                if (nextVis !== currentVisibility) {
                  setPendingVisibility(nextVis);
                }
              }}
              title="Ubah visibilitas naskah (Wajib PIN)"
              className="px-2.5 py-1.5 border border-[#E5E2DC] bg-white text-xs font-medium rounded focus:outline-none focus:border-[#1C1917]"
            >
              <option value="public">Publik</option>
              <option value="private">Privat (PIN)</option>
              <option value="draft">Draf</option>
            </select>

            <button
              onClick={handleAddNode}
              className="px-3 py-1.5 bg-[#8C3B2B] text-[#FAF9F6] text-xs font-medium rounded flex items-center gap-1.5 hover:opacity-90"
            >
              <Plus className="w-3.5 h-3.5" />
              Adegan Baru
            </button>
            <Link
              href={`/read/${storyId}`}
              className="px-3 py-1.5 border border-[#E5E2DC] bg-white text-xs font-medium rounded hover:border-[#1C1917] flex items-center gap-1.5"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Pratinjau Baca
            </Link>
          </div>
        </header>

        <StoryCanvas
          storyId={storyId}
          storyNodes={nodes}
          choices={choices}
          selectedNodeId={selectedNodeId}
          onSelectNode={(n) => setSelectedNodeId(n.id)}
          onRefresh={fetchAll}
        />
      </div>

      {selectedNode && (
        <NodeDrawer
          node={selectedNode}
          allNodes={nodes}
          choices={outgoingChoices}
          entries={entries}
          onClose={() => setSelectedNodeId(null)}
          onRefresh={fetchAll}
        />
      )}

      {pendingVisibility && (
        <AuthorPinGate
          storyId={storyId}
          expectedPin={story?.author_pin}
          purpose="visibility"
          onSuccess={() => {
            const nextVis = pendingVisibility;
            setPendingVisibility(null);
            executeVisibilityChange(nextVis);
          }}
          onCancel={() => setPendingVisibility(null)}
        />
      )}
    </div>
  );
}