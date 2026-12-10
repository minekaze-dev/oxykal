import { createClient } from '@supabase/supabase-js';

const meta = import.meta as any;
const SUPABASE_URL = meta.env?.VITE_SUPABASE_URL || 'https://sveuwbopjslurqrjwywj.supabase.co';
const SUPABASE_ANON_KEY = meta.env?.VITE_SUPABASE_ANON_KEY || 'sb_publishable_71E2p8w2YILuvqqsOaorvA_QuIgJ1uM';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
