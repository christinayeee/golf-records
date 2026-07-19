import { useQuery } from '@tanstack/react-query'
import { fetchAiReports, fetchSession, fetchSessions } from './db'
import { aiConfigured } from './ai'

export function useSessions() {
  return useQuery({ queryKey: ['sessions'], queryFn: fetchSessions })
}

export function useSession(id: string | undefined) {
  return useQuery({
    queryKey: ['session', id],
    queryFn: () => fetchSession(id!),
    enabled: !!id,
  })
}

export function useAiReports() {
  return useQuery({ queryKey: ['ai_reports'], queryFn: fetchAiReports })
}

// 服务器是否已配置 DeepSeek Key
export function useAiHealth() {
  return useQuery({ queryKey: ['ai_health'], queryFn: aiConfigured, staleTime: 60_000 })
}
