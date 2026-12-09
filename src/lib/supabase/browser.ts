import { createBrowserClient } from '@supabase/ssr'
import { SUPABASE_ANON_KEY, SUPABASE_URL } from './env'

export const criarClienteNavegador = () => createBrowserClient(SUPABASE_URL, SUPABASE_ANON_KEY)
