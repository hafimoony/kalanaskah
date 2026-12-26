'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  supabase,
  Story,
  StoryNode,
  NodeChoice,
  WorldEntry,
  StoryVisibility,
  ChoiceCondition,
  ChoiceEffect,
} from '@/lib/supabase';
import { useAuthStore } from '@/lib/authStore';
import LoreSidebar from '@/components/world/LoreSidebar';
import StoryCanvas from '@/components/canvas/StoryCanvas';
import NodeDrawer from '@/components/canvas/NodeDrawer';
import AuthorPinGate, { isStoryUnlocked } from '@/components/auth/AuthorPinGate';
import AuthorAuthModal from '@/components/auth/AuthorAuthModal';
import {
  ArrowLeft,
  Plus,
  BookOpen,
  EyeOff,
  AlertTriangle,
  CheckCircle2,
  Download,
  Upload,
  Flag,
  X,
} from 'lucide-react';

export default function StudioPage() {
  const params = useParams();
  const storyId = params.id as string;
  const { user } = useAuthStore();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [story, setStory] = useState<Story | null>(null);
  const [entries, setEntries] = useState<WorldEntry[]>([]);
  const [nodes, setNodes] = useState<StoryNode[]>([]);
  const [choices, setChoices] = useState<NodeChoice[]>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [loadingStory, setLoadingStory] = useState(true);
  const [unlocked, setUnlocked] = useState(false);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [validatorOpen, setValidatorOpen] = useState(false);
  const [importing, setImporting] = useState(false);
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
        is_ending: false,
      })
      .select()
      .single();

    await fetchAll();
    if (data) setSelectedNodeId(data.id);
  }

  async function handleToggleEnding(node: StoryNode) {
    await supabase
      .from('story_nodes')
      .update({ is_ending: !node.is_ending })
      .eq('id', node.id);
    await fetchAll();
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

  // Diagnostik Validasi Alur (Deteksi Adegan Terputus & Jalur Buntu)
  const flowDiagnostics = useMemo(() => {
    const startNode = nodes.find((n) => n.is_start) || nodes[0];
    const reachable = new Set<string>();

    if (startNode) {
      const queue = [startNode.id];
      while (queue.length > 0) {
        const curr = queue.shift()!;
        if (reachable.has(curr)) continue;
        reachable.add(curr);
        choices
          .filter((c) => c.source_node_id === curr)
          .forEach((c) => {
            if (!reachable.has(c.target_node_id)) queue.push(c.target_node_id);
          });
      }
    }

    const unreachableNodes = nodes.filter((n) => !reachable.has(n.id));
    const unmarkedDeadEnds = nodes.filter(
      (n) => !n.is_ending && !choices.some((c) => c.source_node_id === n.id)
    );

    return { unreachableNodes, unmarkedDeadEnds };
  }, [nodes, choices]);

  const totalWarnings =
    flowDiagnostics.unreachableNodes.length + flowDiagnostics.unmarkedDeadEnds.length;

  // Ekspor Naskah Lengkap ke JSON
  function handleExportJson() {
    if (!story) return;
    const payload = {
      exported_at: new Date().toISOString(),
      story: {
        title: story.title,
        synopsis: story.synopsis,
        tags: story.tags || [],
      },
      world_entries: entries,
      story_nodes: nodes,
      node_choices: choices,
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${story.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'naskah'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // Impor Cadangan JSON ke Kanvas Ini (Mengganti isi adegan & entitas naskah aktif)
  async function handleImportJson(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setImporting(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);

      if (!Array.isArray(parsed.story_nodes)) {
        alert('Format file JSON tidak valid.');
        setImporting(false);
        return;
      }

      // Bersihkan isi lama naskah ini sebelum memuat cadangan JSON
      await supabase.from('node_choices').delete().eq('story_id', storyId);
      await supabase.from('story_nodes').delete().eq('story_id', storyId);
      await supabase.from('world_entries').delete().eq('story_id', storyId);

      const entryIdMap: Record<string, string> = {};
      for (const oldEntry of parsed.world_entries || []) {
        const { data: newEntry } = await supabase
          .from('world_entries')
          .insert({
            story_id: storyId,
            type: oldEntry.type,
            name: oldEntry.name,
            description: oldEntry.description || '',
            initial_affinity: oldEntry.initial_affinity ?? 0,
          })
          .select()
          .single();
        if (newEntry) entryIdMap[oldEntry.id] = newEntry.id;
      }

      const nodeIdMap: Record<string, string> = {};
      for (const oldNode of parsed.story_nodes || []) {
        const { data: newNode } = await supabase
          .from('story_nodes')
          .insert({
            story_id: storyId,
            title: oldNode.title,
            content: oldNode.content,
            mood: oldNode.mood || 'paper',
            pos_x: oldNode.pos_x ?? 200,
            pos_y: oldNode.pos_y ?? 150,
            is_start: Boolean(oldNode.is_start),
            is_ending: Boolean(oldNode.is_ending),
          })
          .select()
          .single();
        if (newNode) nodeIdMap[oldNode.id] = newNode.id;
      }

      for (const oldChoice of parsed.node_choices || []) {
        const mappedSource = nodeIdMap[oldChoice.source_node_id];
        const mappedTarget = nodeIdMap[oldChoice.target_node_id];
        if (!mappedSource || !mappedTarget) continue;

        const mappedConditions: ChoiceCondition[] = (oldChoice.conditions || []).map(
          (c: ChoiceCondition) => ({
            ...c,
            target_id: entryIdMap[c.target_id] || c.target_id,
          })
        );

        const mappedEffects: ChoiceEffect[] = (oldChoice.effects || []).map(
          (eff: ChoiceEffect) => ({
            ...eff,
            target_id: entryIdMap[eff.target_id] || eff.target_id,
          })
        );

        await supabase.from('node_choices').insert({
          story_id: storyId,
          source_node_id: mappedSource,
          target_node_id: mappedTarget,
          label: oldChoice.label,
          conditions: mappedConditions,
          effects: mappedEffects,
        });
      }

      setSelectedNodeId(null);
      await fetchAll();
    } catch {
      alert('Gagal membaca file JSON.');
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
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

      <div className="flex-1 flex flex-col h-screen min-w-0">
        <header className="h-14 border-b border-[#E5E2DC] bg-[#FAF9F6] px-4 flex items-center justify-between gap-2 shrink-0 overflow-x-auto">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link href="/" className="text-[#57534E] hover:text-[#1C1917] shrink-0">
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <h1 className="font-serif text-base sm:text-lg font-medium truncate">
              {story?.title || 'Memuat naskah...'}
            </h1>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Tombol Cepat Tandai Akhir Cerita (Ending) untuk Adegan Terpilih */}
            {selectedNode && (
              <button
                onClick={() => handleToggleEnding(selectedNode)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded border flex items-center gap-1 ${
                  selectedNode.is_ending
                    ? 'bg-[#8C3B2B] text-[#FAF9F6] border-[#8C3B2B]'
                    : 'bg-white text-[#57534E] border-[#E5E2DC] hover:border-[#1C1917]'
                }`}
                title="Tandai adegan terpilih sebagai akhir cerita"
              >
                <Flag className="w-3 h-3" />
                {selectedNode.is_ending ? 'Ending Aktif' : 'Jadikan Ending'}
              </button>
            )}

            {/* Tombol Cek Alur / Flow Validator */}
            <button
              onClick={() => setValidatorOpen(true)}
              className={`px-2.5 py-1.5 border text-xs font-medium rounded flex items-center gap-1.5 ${
                totalWarnings > 0
                  ? 'border-[#8C3B2B]/50 bg-[#8C3B2B]/10 text-[#8C3B2B]'
                  : 'border-[#E5E2DC] bg-white text-[#57534E] hover:border-[#1C1917]'
              }`}
              title="Periksa adegan terputus atau jalur buntu"
            >
              {totalWarnings > 0 ? (
                <AlertTriangle className="w-3.5 h-3.5" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
              )}
              <span>Cek Alur ({totalWarnings})</span>
            </button>

            {/* Ekspor & Impor JSON */}
            <button
              onClick={handleExportJson}
              className="p-1.5 border border-[#E5E2DC] bg-white text-[#57534E] rounded hover:border-[#1C1917]"
              title="Ekspor naskah (.json)"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={importing}
              className="p-1.5 border border-[#E5E2DC] bg-white text-[#57534E] rounded hover:border-[#1C1917] disabled:opacity-50"
              title="Impor cadangan (.json)"
            >
              <Upload className="w-3.5 h-3.5" />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleImportJson}
              className="hidden"
            />

            <select
              value={currentVisibility}
              onChange={(e) => {
                const nextVis = e.target.value as StoryVisibility;
                if (nextVis !== currentVisibility) {
                  setPendingVisibility(nextVis);
                }
              }}
              title="Ubah visibilitas naskah (Wajib PIN)"
              className="px-2 py-1.5 border border-[#E5E2DC] bg-white text-xs font-medium rounded focus:outline-none focus:border-[#1C1917]"
            >
              <option value="public">Publik</option>
              <option value="private">Privat (PIN)</option>
              <option value="draft">Draf</option>
            </select>

            <button
              onClick={handleAddNode}
              className="px-3 py-1.5 bg-[#8C3B2B] text-[#FAF9F6] text-xs font-medium rounded flex items-center gap-1 hover:opacity-90"
            >
              <Plus className="w-3.5 h-3.5" />
              Adegan
            </button>
            <Link
              href={`/read/${storyId}`}
              className="px-2.5 py-1.5 border border-[#E5E2DC] bg-white text-xs font-medium rounded hover:border-[#1C1917] flex items-center gap-1"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Baca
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

      {/* Modal Diagnostik Alur (Flow Validator) */}
      {validatorOpen && (
        <div className="fixed inset-0 z-50 bg-[#1C1917]/40 backdrop-blur-[1px] flex items-center justify-center px-6">
          <div className="w-full max-w-md bg-white border border-[#E5E2DC] rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl font-medium text-[#1C1917]">
                Diagnostik Alur Cerita
              </h2>
              <button
                onClick={() => setValidatorOpen(false)}
                className="text-[#78716C] hover:text-[#1C1917]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {totalWarnings === 0 ? (
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded text-xs text-emerald-900 leading-relaxed">
                Seluruh adegan terhubung dari babak pembuka dan setiap ujung cabang sudah bertanda akhir cerita.
              </div>
            ) : (
              <div className="space-y-4 max-h-72 overflow-y-auto text-xs">
                {flowDiagnostics.unreachableNodes.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="font-mono uppercase tracking-wider text-[#8C3B2B]">
                      Adegan Tidak Terjangkau ({flowDiagnostics.unreachableNodes.length})
                    </p>
                    <p className="text-[#57534E]">
                      Tidak ada jalur pilihan dari babak pembuka yang mengarah ke adegan ini:
                    </p>
                    <div className="space-y-1 pt-1">
                      {flowDiagnostics.unreachableNodes.map((n) => (
                        <button
                          key={n.id}
                          onClick={() => {
                            setSelectedNodeId(n.id);
                            setValidatorOpen(false);
                          }}
                          className="w-full text-left px-3 py-2 bg-[#FAF9F6] border border-[#E5E2DC] rounded hover:border-[#8C3B2B] font-medium"
                        >
                          • {n.title}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {flowDiagnostics.unmarkedDeadEnds.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="font-mono uppercase tracking-wider text-[#8C3B2B]">
                      Ujung Cabang Belum Ditandai Ending ({flowDiagnostics.unmarkedDeadEnds.length})
                    </p>
                    <p className="text-[#57534E]">
                      Adegan ini belum memiliki pilihan lanjutan. Klik untuk menyambungkannya atau tandai sebagai Ending:
                    </p>
                    <div className="space-y-1 pt-1">
                      {flowDiagnostics.unmarkedDeadEnds.map((n) => (
                        <button
                          key={n.id}
                          onClick={() => {
                            setSelectedNodeId(n.id);
                            setValidatorOpen(false);
                          }}
                          className="w-full text-left px-3 py-2 bg-[#FAF9F6] border border-[#E5E2DC] rounded hover:border-[#8C3B2B] font-medium"
                        >
                          • {n.title}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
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