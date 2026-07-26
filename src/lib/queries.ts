import { useQuery } from '@tanstack/react-query'
import {
  fetchAiReports,
  fetchFriends,
  fetchProfile,
  fetchSession,
  fetchSessions,
  fetchSessionsForUser,
} from './db'
import { aiConfigured, visionConfigured } from './ai'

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

// 服务器是否已配置 Gemini 视觉 Key（图片识别）
export function useVisionHealth() {
  return useQuery({ queryKey: ['vision_health'], queryFn: visionConfigured, staleTime: 60_000 })
}

export function useFriends() {
  return useQuery({ queryKey: ['friends'], queryFn: fetchFriends })
}

export function useProfile(id: string | undefined) {
  return useQuery({
    queryKey: ['profile', id],
    queryFn: () => fetchProfile(id!),
    enabled: !!id,
  })
}

export function useFriendSessions(id: string | undefined) {
  return useQuery({
    queryKey: ['friend_sessions', id],
    queryFn: () => fetchSessionsForUser(id!),
    enabled: !!id,
  })
}
