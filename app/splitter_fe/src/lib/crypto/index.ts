export * from './types'
export * from './elgamal'
export * from './proofs'

// Re-export commonly used functions
export { SimplifiedElGamal } from './elgamal'
export {
  generateRangeProof,
  generatePaymentProof,
  generateReceiverProofs,
  verifySharesValid,
} from './proofs'

import { keccak_256 } from '@noble/hashes/sha3'
import { randomBytes } from '@noble/hashes/utils'

// Helper function to create receiver commitment
export function createReceiverCommitment(address: string, share: number): Uint8Array {
  const salt = randomBytes(32)
  const data = new Uint8Array([
    ...new TextEncoder().encode(address),
    ...new Uint8Array(new Uint32Array([share]).buffer),
    ...salt,
  ])
  return keccak_256(data)
}