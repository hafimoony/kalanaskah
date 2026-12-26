import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type StoryMood = 'paper' | 'sepia' | 'dusk' | 'noir';
export type StoryVisibility = 'public' | 'private' | 'draft';

export type Author = {
  id: string;
  username: string;
  created_at: string;
};

export type Story = {
  id: string;
  title: string;
  synopsis: string;
  author_pin?: string | null;
  author_id?: string | null;
  author_username?: string | null;
  visibility?: StoryVisibility;
  tags?: string[] | null;
  kudos_count?: number;
  read_count?: number;
  created_at: string;
};

export type WorldEntry = {
  id: string;
  story_id: string;
  type: 'character' | 'item';
  name: string;
  description: string;
  initial_affinity: number;
  created_at: string;
};

export type StoryNode = {
  id: string;
  story_id: string;
  title: string;
  content: string;
  mood: StoryMood;
  pos_x: number;
  pos_y: number;
  is_start: boolean;
  is_ending?: boolean;
  created_at: string;
};

export type ChoiceCondition =
  | { type: 'item'; target_id: string; operator: 'has' | 'missing' | 'not_has' }
  | {
      type: 'affinity';
      target_id: string;
      operator: '>=' | '<=' | '>' | '<' | '==';
      value: number;
    };

export type ChoiceEffect =
  | { type: 'affinity'; target_id: string; delta: number }
  | { type: 'item'; target_id: string; action: 'add' | 'remove' };

export type NodeChoice = {
  id: string;
  story_id: string;
  source_node_id: string;
  target_node_id: string;
  label: string;
  conditions: ChoiceCondition[];
  effects: ChoiceEffect[];
  created_at: string;
};