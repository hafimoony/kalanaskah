'use client';

import { useState } from 'react';
import { supabase, WorldEntry } from '@/lib/supabase';
import { Plus, Trash2, User, KeyRound } from 'lucide-react';

type Props = {
  storyId: string;
  entries: WorldEntry[];
  onRefresh: () => void;
};

export default function LoreSidebar({ storyId, entries, onRefresh }: Props) {
  const [type, setType] = useState<'character' | 'item'>('character');
  const [name, setName] = useState('');
  const [affinity, setAffinity] = useState(0);
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setLoading(true);

    await supabase.from('world_entries').insert({
      story_id: storyId,
      type,
      name: name.trim(),
      initial_affinity: type === 'character' ? affinity : 0,
      description: description.trim() || null,
    });

    setName('');
    setAffinity(0);
    setDescription('');
    setLoading(false);
    onRefresh();
  }

  async function handleDelete(id: string) {
    await supabase.from('world_entries').delete().eq('id', id);
    onRefresh();
  }

  return (
    <aside className="w-80 border-r border-[#E5E2DC] bg-[#FAF9F6] h-screen flex flex-col">
      <div className="p-4 border-b border-[#E5E2DC]">
        <h2 className="font-serif text-lg font-medium">Arsip Dunia</h2>
      </div>

      <form onSubmit={handleAdd} className="p-4 border-b border-[#E5E2DC] space-y-3 text-sm">
        <div className="grid grid-cols-2 border border-[#E5E2DC] rounded overflow-hidden">
          <button
            type="button"
            onClick={() => setType('character')}
            className={`py-1.5 text-xs font-medium ${
              type === 'character' ? 'bg-[#1C1917] text-[#FAF9F6]' : 'bg-transparent text-[#57534E]'
            }`}
          >
            Karakter
          </button>
          <button
            type="button"
            onClick={() => setType('item')}
            className={`py-1.5 text-xs font-medium ${
              type === 'item' ? 'bg-[#1C1917] text-[#FAF9F6]' : 'bg-transparent text-[#57534E]'
            }`}
          >
            Item
          </button>
        </div>

        <input
          type="text"
          placeholder={type === 'character' ? 'Nama karakter' : 'Nama item'}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full px-3 py-1.5 bg-white border border-[#E5E2DC] rounded focus:outline-none focus:border-[#1C1917]"
        />

        {type === 'character' && (
          <div className="flex items-center justify-between">
            <label className="text-xs text-[#57534E]">Relasi Awal</label>
            <input
              type="number"
              value={affinity}
              onChange={(e) => setAffinity(Number(e.target.value))}
              className="w-20 px-2 py-1 bg-white border border-[#E5E2DC] rounded text-right"
            />
          </div>
        )}

        <textarea
          rows={2}
          placeholder="Catatan singkat"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full px-3 py-1.5 bg-white border border-[#E5E2DC] rounded focus:outline-none focus:border-[#1C1917]"
        />

        <button
          type="submit"
          disabled={loading}
          className="w-full py-1.5 bg-[#8C3B2B] text-[#FAF9F6] rounded text-xs font-medium flex items-center justify-center gap-1.5 hover:opacity-90 disabled:opacity-50"
        >
          <Plus className="w-3.5 h-3.5" />
          Simpan Entitas
        </button>
      </form>

      <div className="flex-1 overflow-y-auto divide-y divide-[#E5E2DC]">
        {entries.map((entry) => (
          <div key={entry.id} className="p-3.5 flex items-start justify-between gap-2 group">
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-sm font-medium">
                {entry.type === 'character' ? (
                  <User className="w-3.5 h-3.5 text-[#8C3B2B]" />
                ) : (
                  <KeyRound className="w-3.5 h-3.5 text-[#1E3A5F]" />
                )}
                <span>{entry.name}</span>
                {entry.type === 'character' && (
                  <span className="text-[11px] font-mono text-[#78716C]">
                    ({entry.initial_affinity >= 0 ? `+${entry.initial_affinity}` : entry.initial_affinity})
                  </span>
                )}
              </div>
              {entry.description && (
                <p className="text-xs text-[#57534E] leading-snug">{entry.description}</p>
              )}
            </div>
            <button
              onClick={() => handleDelete(entry.id)}
              className="opacity-0 group-hover:opacity-100 text-[#78716C] hover:text-[#8C3B2B] transition-opacity"
              aria-label="Hapus"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </aside>
  );
}