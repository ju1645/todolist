import { createClient } from '@supabase/supabase-js'
import type { SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_KEY

// 설정값이 없으면 null → 로그인/동기화 없이 기기 저장 모드로만 동작
export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null
