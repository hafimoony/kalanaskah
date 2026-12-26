import { createClient } from '@supabase/supabase-js';

const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim();
const supabaseAnonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').trim();

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type Story = {
  id: string;
  title: string;
  synopsis: string;
  author_pin?: string | null;
  created_at: string;
};

export type WorldEntry = {
  id: string;
  story_id: string;
  type: 'character' | 'item' | 'location';
  name: string;
  initial_affinity: number;
  description: string | null;
};

export type StoryMood = 'paper' | 'sepia' | 'noir' | 'dusk';

export type StoryNode = {
  id: string;
  story_id: string;
  title: string;
  content: string;
  mood: StoryMood;
  pos_x: number;
  pos_y: number;
  is_start: boolean;
};

export type ChoiceCondition =
  | { type: 'item'; target_id: string; operator: 'has' | 'missing' }
  | { type: 'affinity'; target_id: string; operator: '>=' | '<='; value: number };

export type ChoiceEffect =
  | { type: 'item'; target_id: string; action: 'add' | 'remove' }
  | { type: 'affinity'; target_id: string; delta: number };

export type NodeChoice = {
  id: string;
  story_id: string;
  source_node_id: string;
  target_node_id: string;
  label: string;
  conditions: ChoiceCondition[];
  effects: ChoiceEffect[];
};