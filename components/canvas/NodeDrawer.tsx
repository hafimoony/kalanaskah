'use client';

import { useEffect, useState } from 'react';
import {
  supabase,
  StoryNode,
  StoryMood,
  NodeChoice,
  WorldEntry,
  ChoiceCondition,
  ChoiceEffect,
} from '@/lib/supabase';
import { X, Plus, Trash2, Check } from 'lucide-react';

type Props = {
  node: StoryNode;
  allNodes: StoryNode[];
  choices: NodeChoice[];
  entries: WorldEntry[];
  onClose: () => void;
  onRefresh: () => void;
};

export default function NodeDrawer({
  node,
  allNodes,
  choices,
  entries,
  onClose,
  onRefresh,
}: Props) {
  const [title, setTitle] = useState(node.title);
  const [content, setContent] = useState(node.content);
  const [mood, setMood] = useState<StoryMood>(node.mood);
  const [isStart, setIsStart] = useState(node.is_start);
  const [saving, setSaving] = useState(false);

  const [localChoices, setLocalChoices] = useState<NodeChoice[]>(choices);

  useEffect(() => {
    setTitle(node.title);
    setContent(node.content);
    setMood(node.mood);
    setIsStart(node.is_start);
    setLocalChoices(choices);
  }, [node, choices]);

  const characters = entries.filter((e) => e.type === 'character');
  const items = entries.filter((e) => e.type === 'item');

  async function handleSaveNode() {
    setSaving(true);

    if (isStart && !node.is_start) {
      await supabase
        .from('story_nodes')
        .update({ is_start: false })
        .eq('story_id', node.story_id);
    }

    await supabase
      .from('story_nodes')
      .update({
        title: title.trim() || 'Tanpa Judul',
        content,
        mood,
        is_start: isStart,
      })
      .eq('id', node.id);

    for (const ch of localChoices) {
      await supabase
        .from('node_choices')
        .update({
          label: ch.label,
          conditions: ch.conditions,
          effects: ch.effects,
        })
        .eq('id', ch.id);
    }

    setSaving(false);
    onRefresh();
  }

  async function handleDeleteNode() {
    await supabase.from('story_nodes').delete().eq('id', node.id);
    onClose();
    onRefresh();
  }

  async function handleDeleteChoice(choiceId: string) {
    await supabase.from('node_choices').delete().eq('id', choiceId);
    onRefresh();
  }

  function updateChoiceLabel(idx: number, label: string) {
    const copy = [...localChoices];
    copy[idx] = { ...copy[idx], label };
    setLocalChoices(copy);
  }

  function addCondition(idx: number) {
    const defaultTarget = items[0]?.id || characters[0]?.id;
    if (!defaultTarget) return;

    const newCond: ChoiceCondition = items[0]
      ? { type: 'item', target_id: items[0].id, operator: 'has' }
      : { type: 'affinity', target_id: characters[0].id, operator: '>=', value: 1 };

    const copy = [...localChoices];
    copy[idx] = {
      ...copy[idx],
      conditions: [...(copy[idx].conditions || []), newCond],
    };
    setLocalChoices(copy);
  }

  function updateCondition(choiceIdx: number, condIdx: number, updated: ChoiceCondition) {
    const copy = [...localChoices];
    const conds = [...copy[choiceIdx].conditions];
    conds[condIdx] = updated;
    copy[choiceIdx] = { ...copy[choiceIdx], conditions: conds };
    setLocalChoices(copy);
  }

  function removeCondition(choiceIdx: number, condIdx: number) {
    const copy = [...localChoices];
    copy[choiceIdx] = {
      ...copy[choiceIdx],
      conditions: copy[choiceIdx].conditions.filter((_, i) => i !== condIdx),
    };
    setLocalChoices(copy);
  }

  function addEffect(idx: number) {
    const defaultTarget = characters[0]?.id || items[0]?.id;
    if (!defaultTarget) return;

    const newEff: ChoiceEffect = characters[0]
      ? { type: 'affinity', target_id: characters[0].id, delta: 1 }
      : { type: 'item', target_id: items[0].id, action: 'add' };

    const copy = [...localChoices];
    copy[idx] = {
      ...copy[idx],
      effects: [...(copy[idx].effects || []), newEff],
    };
    setLocalChoices(copy);
  }

  function updateEffect(choiceIdx: number, effIdx: number, updated: ChoiceEffect) {
    const copy = [...localChoices];
    const effs = [...copy[choiceIdx].effects];
    effs[effIdx] = updated;
    copy[choiceIdx] = { ...copy[choiceIdx], effects: effs };
    setLocalChoices(copy);
  }

  function removeEffect(choiceIdx: number, effIdx: number) {
    const copy = [...localChoices];
    copy[choiceIdx] = {
      ...copy[choiceIdx],
      effects: copy[choiceIdx].effects.filter((_, i) => i !== effIdx),
    };
    setLocalChoices(copy);
  }

  return (
    <aside className="w-96 border-l border-[#E5E2DC] bg-[#FAF9F6] h-screen flex flex-col shrink-0 z-20">
      <div className="p-4 border-b border-[#E5E2DC] flex items-center justify-between">
        <span className="text-xs font-mono uppercase tracking-wider text-[#78716C]">Sunting Adegan</span>
        <button onClick={onClose} className="text-[#57534E] hover:text-[#1C1917]">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5 text-sm">
        <div className="space-y-2">
          <label className="text-xs text-[#57534E]">Judul Adegan</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-3 py-1.5 bg-white border border-[#E5E2DC] rounded font-serif text-base focus:outline-none focus:border-[#1C1917]"
          />
        </div>

        <div className="space-y-2">
          <label className="text-xs text-[#57534E]">Isi Naskah</label>
          <textarea
            rows={6}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="w-full px-3 py-2 bg-white border border-[#E5E2DC] rounded font-serif text-base leading-relaxed focus:outline-none focus:border-[#1C1917]"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-xs text-[#57534E]">Suasana Layar</label>
            <select
              value={mood}
              onChange={(e) => setMood(e.target.value as StoryMood)}
              className="w-full px-2.5 py-1.5 bg-white border border-[#E5E2DC] rounded text-xs"
            >
              <option value="paper">Paper (Kertas Terang)</option>
              <option value="sepia">Sepia (Nostalgia)</option>
              <option value="dusk">Dusk (Senja Kelabu)</option>
              <option value="noir">Noir (Gelap Tegang)</option>
            </select>
          </div>

          <div className="flex items-end pb-1.5">
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={isStart}
                onChange={(e) => setIsStart(e.target.checked)}
                className="accent-[#8C3B2B]"
              />
              Adegan Pembuka
            </label>
          </div>
        </div>

        <div className="border-t border-[#E5E2DC] pt-4 space-y-3">
          <div className="text-xs font-mono uppercase tracking-wider text-[#78716C]">
            Cabang Pilihan ({localChoices.length})
          </div>

          {localChoices.length === 0 ? (
            <p className="text-xs text-[#78716C]">
              Tarik garis dari titik bawah adegan ini ke adegan lain di kanvas untuk membuat pilihan.
            </p>
          ) : (
            localChoices.map((choice, cIdx) => {
              const targetNode = allNodes.find((n) => n.id === choice.target_node_id);
              return (
                <div key={choice.id} className="p-3 bg-white border border-[#E5E2DC] rounded space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono text-[#78716C] truncate">
                      Ke: {targetNode?.title || 'Adegan'}
                    </span>
                    <button
                      onClick={() => handleDeleteChoice(choice.id)}
                      className="text-[#78716C] hover:text-[#8C3B2B]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <input
                    type="text"
                    value={choice.label}
                    onChange={(e) => updateChoiceLabel(cIdx, e.target.value)}
                    placeholder="Teks tombol pilihan"
                    className="w-full px-2.5 py-1.5 bg-[#FAF9F6] border border-[#E5E2DC] rounded text-xs"
                  />

                  {/* Syarat Pilihan */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-[#57534E]">Syarat Muncul</span>
                      {entries.length > 0 && (
                        <button
                          type="button"
                          onClick={() => addCondition(cIdx)}
                          className="text-[11px] text-[#1E3A5F] hover:underline flex items-center gap-0.5"
                        >
                          <Plus className="w-3 h-3" /> Syarat
                        </button>
                      )}
                    </div>

                    {(choice.conditions || []).map((cond, condIdx) => (
                      <div key={condIdx} className="flex items-center gap-1 text-[11px]">
                        <select
                          value={cond.target_id}
                          onChange={(e) => {
                            const selected = entries.find((en) => en.id === e.target.value);
                            if (!selected) return;
                            if (selected.type === 'item') {
                              updateCondition(cIdx, condIdx, {
                                type: 'item',
                                target_id: selected.id,
                                operator: 'has',
                              });
                            } else {
                              updateCondition(cIdx, condIdx, {
                                type: 'affinity',
                                target_id: selected.id,
                                operator: '>=',
                                value: 1,
                              });
                            }
                          }}
                          className="flex-1 px-1.5 py-1 border border-[#E5E2DC] rounded bg-[#FAF9F6]"
                        >
                          {entries.map((en) => (
                            <option key={en.id} value={en.id}>
                              {en.name}
                            </option>
                          ))}
                        </select>

                        {cond.type === 'item' ? (
                          <select
                            value={cond.operator}
                            onChange={(e) =>
                              updateCondition(cIdx, condIdx, {
                                ...cond,
                                operator: e.target.value as 'has' | 'missing',
                              })
                            }
                            className="px-1.5 py-1 border border-[#E5E2DC] rounded bg-[#FAF9F6]"
                          >
                            <option value="has">Punya</option>
                            <option value="missing">Tidak Punya</option>
                          </select>
                        ) : (
                          <>
                            <select
                              value={cond.operator}
                              onChange={(e) =>
                                updateCondition(cIdx, condIdx, {
                                  ...cond,
                                  operator: e.target.value as '>=' | '<=',
                                })
                              }
                              className="px-1 py-1 border border-[#E5E2DC] rounded bg-[#FAF9F6]"
                            >
                              <option value=">=">&ge;</option>
                              <option value="<=">&le;</option>
                            </select>
                            <input
                              type="number"
                              value={cond.value}
                              onChange={(e) =>
                                updateCondition(cIdx, condIdx, {
                                  ...cond,
                                  value: Number(e.target.value),
                                })
                              }
                              className="w-12 px-1 py-1 border border-[#E5E2DC] rounded text-right"
                            />
                          </>
                        )}

                        <button
                          onClick={() => removeCondition(cIdx, condIdx)}
                          className="text-[#78716C] hover:text-[#8C3B2B] px-1"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Dampak Pilihan */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-[#57534E]">Dampak Pilihan</span>
                      {entries.length > 0 && (
                        <button
                          type="button"
                          onClick={() => addEffect(cIdx)}
                          className="text-[11px] text-[#8C3B2B] hover:underline flex items-center gap-0.5"
                        >
                          <Plus className="w-3 h-3" /> Dampak
                        </button>
                      )}
                    </div>

                    {(choice.effects || []).map((eff, effIdx) => (
                      <div key={effIdx} className="flex items-center gap-1 text-[11px]">
                        <select
                          value={eff.target_id}
                          onChange={(e) => {
                            const selected = entries.find((en) => en.id === e.target.value);
                            if (!selected) return;
                            if (selected.type === 'item') {
                              updateEffect(cIdx, effIdx, {
                                type: 'item',
                                target_id: selected.id,
                                action: 'add',
                              });
                            } else {
                              updateEffect(cIdx, effIdx, {
                                type: 'affinity',
                                target_id: selected.id,
                                delta: 1,
                              });
                            }
                          }}
                          className="flex-1 px-1.5 py-1 border border-[#E5E2DC] rounded bg-[#FAF9F6]"
                        >
                          {entries.map((en) => (
                            <option key={en.id} value={en.id}>
                              {en.name}
                            </option>
                          ))}
                        </select>

                        {eff.type === 'item' ? (
                          <select
                            value={eff.action}
                            onChange={(e) =>
                              updateEffect(cIdx, effIdx, {
                                ...eff,
                                action: e.target.value as 'add' | 'remove',
                              })
                            }
                            className="px-1.5 py-1 border border-[#E5E2DC] rounded bg-[#FAF9F6]"
                          >
                            <option value="add">+ Dapat</option>
                            <option value="remove">- Hilang</option>
                          </select>
                        ) : (
                          <input
                            type="number"
                            value={eff.delta}
                            onChange={(e) =>
                              updateEffect(cIdx, effIdx, {
                                ...eff,
                                delta: Number(e.target.value),
                              })
                            }
                            className="w-14 px-1 py-1 border border-[#E5E2DC] rounded text-right"
                          />
                        )}

                        <button
                          onClick={() => removeEffect(cIdx, effIdx)}
                          className="text-[#78716C] hover:text-[#8C3B2B] px-1"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="p-4 border-t border-[#E5E2DC] flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleDeleteNode}
          className="px-3 py-1.5 text-xs text-[#8C3B2B] border border-[#E5E2DC] rounded hover:bg-[#8C3B2B]/5"
        >
          Hapus Adegan
        </button>
        <button
          type="button"
          onClick={handleSaveNode}
          disabled={saving}
          className="px-4 py-1.5 bg-[#1C1917] text-[#FAF9F6] text-xs font-medium rounded flex items-center gap-1.5 hover:opacity-90 disabled:opacity-50"
        >
          <Check className="w-3.5 h-3.5" />
          {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
        </button>
      </div>
    </aside>
  );
}