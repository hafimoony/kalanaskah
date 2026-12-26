# KalaNaskah

**KalaNaskah** adalah aplikasi web studio fiksi interaktif bercabang (*branching interactive fiction*) dan arsip dunia (*worldbuilding*). Penulis dapat merangkai alur adegan secara visual di atas kanvas *node-based*, mengatur syarat serta dampak pilihan cerita, dan membagikan tautan baca interaktif kepada pembaca.

## Fitur Utama

- **Kanvas Alur Visual (`@xyflow/react`)**: Membuat, menyusun posisi, dan menghubungkan adegan cerita secara interaktif dengan penyimpanan koordinat otomatis.
- **Arsip Dunia (*Worldbuilding*)**: Mengelola entitas karakter (beserta skor relasi awal) dan item kunci yang terintegrasi langsung dengan logika cerita.
- **Cabang Bersyarat & Dampak Dinamis**: Mengunci atau membuka opsi dialog berdasarkan kepemilikan item maupun ambang skor relasi karakter, serta memicu perubahan status saat pilihan diambil.
- **Mode Baca Adaptif & Progres Lokal**: Mendukung empat suasana layar (*Paper*, *Sepia*, *Dusk*, *Noir*) dan menyimpan progres baca tiap cerita secara otomatis di perangkat pengunjung melalui `localStorage`.
- **Proteksi PIN Penulis per Naskah**: Pengunjung bebas membaca seluruh katalog naskah, sementara akses ke Studio dan penghapusan naskah dilindungi oleh kode PIN kustom milik masing-masing penulis.

## Teknologi yang Digunakan

- **Framework**: Next.js (App Router), React, TypeScript
- **Styling**: Tailwind CSS v4 (`@tailwindcss/postcss`), Lucide Icons
- **Kanvas & State**: React Flow (`@xyflow/react`), Zustand (`persist` middleware)
- **Database & Backend**: Supabase (PostgreSQL)

## Struktur Database (Supabase)

Jalankan skema SQL berikut pada **SQL Editor** Supabase sebelum menjalankan aplikasi:

```sql
CREATE TABLE stories (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  synopsis TEXT,
  author_pin TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE world_entries (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  story_id UUID REFERENCES stories(id) ON DELETE CASCADE,
  type TEXT CHECK (type IN ('character', 'item')) NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  initial_affinity INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE story_nodes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  story_id UUID REFERENCES stories(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  mood TEXT DEFAULT 'paper',
  pos_x DOUBLE PRECISION DEFAULT 200,
  pos_y DOUBLE PRECISION DEFAULT 150,
  is_start BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE node_choices (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  story_id UUID REFERENCES stories(id) ON DELETE CASCADE,
  source_node_id UUID REFERENCES story_nodes(id) ON DELETE CASCADE,
  target_node_id UUID REFERENCES story_nodes(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  conditions JSONB DEFAULT '[]'::jsonb,
  effects JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now()
);