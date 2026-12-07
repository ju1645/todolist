/// <reference types="vite/client" />

// .env.local / GitHub Actions 변수로 주입되는 값
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string
  readonly VITE_SUPABASE_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
