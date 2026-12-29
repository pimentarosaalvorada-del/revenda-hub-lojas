import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL ?? 'https://lbyernyvarlbfdhnqeup.supabase.co';
const SUPABASE_ANON_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY ?? 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxieWVybnl2YXJsYmZkaG5xZXVwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTg0NDM0ODAsImV4cCI6MjExNDAxOTQ4MH0.tqrt7-IfN2ikOi7tyJw4CbGZI5RfxH_u_OYX1x4ITNk';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
