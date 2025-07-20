import { atom, useAtom } from 'jotai'
import { atomWithStorage } from 'jotai/utils'
import { PrivacyMode, DecryptionMode } from '@/lib/crypto'

// Store user's preferred privacy settings
export const privacyPreferencesAtom = atomWithStorage('privacy-preferences', {
  defaultPrivacyMode: PrivacyMode.AmountsOnly,
  defaultDecryptionMode: DecryptionMode.Authority,
  autoGenerateProofs: true,
  cacheProofs: true,
})

// Cache for generated proofs (session-only)
interface ProofCacheEntry {
  proof: string
  timestamp: number
  txHash?: string
}

export const proofCacheAtom = atom<Map<string, ProofCacheEntry>>(new Map())

// Active privacy sessions
interface PrivacySession {
  splitterAddress: string
  privacyMode: PrivacyMode
  decryptionMode: DecryptionMode
  userKeypair?: { publicKey: string; secretKey: string }
  sessionStart: number
}

export const activeSessionsAtom = atom<PrivacySession[]>([])

// Hooks for convenience
export function usePrivacyPreferences() {
  return useAtom(privacyPreferencesAtom)
}

export function useProofCache() {
  const [cache, setCache] = useAtom(proofCacheAtom)
  
  const addProof = (key: string, proof: string, txHash?: string) => {
    setCache(prev => {
      const newCache = new Map(prev)
      newCache.set(key, {
        proof,
        timestamp: Date.now(),
        txHash
      })
      return newCache
    })
  }
  
  const getProof = (key: string): ProofCacheEntry | undefined => {
    return cache.get(key)
  }
  
  const clearExpiredProofs = (maxAge: number = 3600000) => { // 1 hour default
    setCache(prev => {
      const newCache = new Map(prev)
      const now = Date.now()
      
      for (const [key, entry] of newCache.entries()) {
        if (now - entry.timestamp > maxAge) {
          newCache.delete(key)
        }
      }
      
      return newCache
    })
  }
  
  return {
    cache,
    addProof,
    getProof,
    clearExpiredProofs
  }
}

export function usePrivacySessions() {
  const [sessions, setSessions] = useAtom(activeSessionsAtom)
  
  const addSession = (session: Omit<PrivacySession, 'sessionStart'>) => {
    setSessions(prev => [...prev, { ...session, sessionStart: Date.now() }])
  }
  
  const removeSession = (splitterAddress: string) => {
    setSessions(prev => prev.filter(s => s.splitterAddress !== splitterAddress))
  }
  
  const getSession = (splitterAddress: string): PrivacySession | undefined => {
    return sessions.find(s => s.splitterAddress === splitterAddress)
  }
  
  const clearExpiredSessions = (maxAge: number = 86400000) => { // 24 hours default
    setSessions(prev => {
      const now = Date.now()
      return prev.filter(s => now - s.sessionStart < maxAge)
    })
  }
  
  return {
    sessions,
    addSession,
    removeSession,
    getSession,
    clearExpiredSessions
  }
}

// Stats tracking
interface PrivacyStats {
  totalPrivatePayments: number
  totalAmountHidden: string // Store as string for JSON serialization
  proofsGenerated: number
  lastPrivatePayment?: number
}

export const privacyStatsAtom = atomWithStorage<PrivacyStats>('privacy-stats', {
  totalPrivatePayments: 0,
  totalAmountHidden: '0',
  proofsGenerated: 0,
})

export function usePrivacyStats() {
  const [stats, setStats] = useAtom(privacyStatsAtom)
  
  const recordPrivatePayment = (amount: bigint) => {
    setStats(prev => ({
      ...prev,
      totalPrivatePayments: prev.totalPrivatePayments + 1,
      totalAmountHidden: (BigInt(prev.totalAmountHidden) + amount).toString(),
      lastPrivatePayment: Date.now()
    }))
  }
  
  const recordProofGeneration = () => {
    setStats(prev => ({
      ...prev,
      proofsGenerated: prev.proofsGenerated + 1
    }))
  }
  
  return {
    stats,
    recordPrivatePayment,
    recordProofGeneration
  }
}