import { useQuery } from '@tanstack/react-query'
import { fetchAiReports, fetchSession, fetchSessions } from './db'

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
