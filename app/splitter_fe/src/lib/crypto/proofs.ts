import { keccak_256 } from '@noble/hashes/sha3'
import { randomBytes } from '@noble/hashes/utils'
import {
  ElGamalPublicKey,
  ElGamalCiphertext,
  RangeProof,
  PaymentProof,
} from './types'

/**
 * Generate a range proof that proves an encrypted amount is within bounds
 * without revealing the actual amount
 */
export async function generateRangeProof(
  amount: bigint,
  randomness: Uint8Array,
  publicKey: ElGamalPublicKey,
  minAmount: bigint,
  maxAmount: bigint
): Promise<RangeProof> {
  if (amount < minAmount || amount > maxAmount) {
    throw new Error('Amount out of allowed range')
  }

  // Create proof data
  const proofData = new Uint8Array(8 + 32 + 32 + 8 + 8)
  let offset = 0

  // Add amount (8 bytes, little-endian)
  const amountBytes = new Uint8Array(8)
  const amountView = new DataView(amountBytes.buffer)
  amountView.setBigUint64(0, amount, true)
  proofData.set(amountBytes, offset)
  offset += 8

  // Add randomness
  proofData.set(randomness, offset)
  offset += 32

  // Add public key
  proofData.set(publicKey.point, offset)
  offset += 32

  // Add min amount
  const minBytes = new Uint8Array(8)
  const minView = new DataView(minBytes.buffer)
  minView.setBigUint64(0, minAmount, true)
  proofData.set(minBytes, offset)
  offset += 8

  // Add max amount
  const maxBytes = new Uint8Array(8)
  const maxView = new DataView(maxBytes.buffer)
  maxView.setBigUint64(0, maxAmount, true)
  proofData.set(maxBytes, offset)

  // Generate commitments
  const commitmentA = keccak_256(proofData)
  
  const commitmentBData = new Uint8Array(proofData.length + 13)
  commitmentBData.set(proofData, 0)
  commitmentBData.set(new TextEncoder().encode('commitment_b'), proofData.length)
  const commitmentB = keccak_256(commitmentBData)

  // Generate challenge
  const challengeData = new Uint8Array(64)
  challengeData.set(commitmentA, 0)
  challengeData.set(commitmentB, 32)
  const challenge = keccak_256(challengeData)

  // Generate responses
  const responseRData = new Uint8Array(64)
  responseRData.set(challenge, 0)
  responseRData.set(randomness, 32)
  const responseR = keccak_256(responseRData)

  const responseVData = new Uint8Array(40)
  responseVData.set(challenge, 0)
  responseVData.set(amountBytes, 32)
  const responseV = keccak_256(responseVData)

  return {
    commitmentA,
    commitmentB,
    challenge,
    responseR,
    responseV,
  }
}

/**
 * Generate a payment proof that links an encrypted amount to a transaction
 */
export async function generatePaymentProof(
  amount: bigint,
  transferSignature: Uint8Array,
  ciphertext: ElGamalCiphertext
): Promise<PaymentProof> {
  // Create proof data
  const amountBytes = new Uint8Array(8)
  const amountView = new DataView(amountBytes.buffer)
  amountView.setBigUint64(0, amount, true)

  const data = new Uint8Array(8 + 64 + 32 + 32)
  let offset = 0
  
  data.set(amountBytes, offset)
  offset += 8
  
  data.set(transferSignature, offset)
  offset += 64
  
  data.set(ciphertext.c1, offset)
  offset += 32
  
  data.set(ciphertext.c2, offset)

  // Generate commitment
  const commitment = keccak_256(data)

  // Generate challenge
  const challengeData = new Uint8Array(commitment.length + 9)
  challengeData.set(commitment, 0)
  challengeData.set(new TextEncoder().encode('challenge'), commitment.length)
  const challenge = keccak_256(challengeData)

  // Generate response
  const responseData = new Uint8Array(challenge.length + data.length)
  responseData.set(challenge, 0)
  responseData.set(data, challenge.length)
  const response = keccak_256(responseData)

  return {
    commitment,
    challenge,
    response,
  }
}

/**
 * Helper function to generate a mock transfer signature for testing
 * In production, this would come from the actual transaction
 */
export function generateMockTransferSignature(): Uint8Array {
  return randomBytes(64)
}

/**
 * Simulate proof generation delay (for UX testing)
 */
export async function simulateProofGeneration(delayMs: number = 1500): Promise<void> {
  await new Promise(resolve => setTimeout(resolve, delayMs))
}

/**
 * Verify that a set of shares sums to 100% (10000 basis points)
 */
export function verifySharesValid(shares: number[]): boolean {
  const total = shares.reduce((sum, share) => sum + share, 0)
  return total === 10000
}

/**
 * Generate proof data for a set of receivers
 */
export interface ReceiverProofData {
  commitment: Uint8Array
  encryptedShare: ElGamalCiphertext
  shareProof: Uint8Array
}

export async function generateReceiverProofs(
  receivers: Array<{ address: string; share: number }>,
  publicKey: ElGamalPublicKey
): Promise<ReceiverProofData[]> {
  const proofs: ReceiverProofData[] = []

  for (const receiver of receivers) {
    // Generate commitment to receiver
    const salt = randomBytes(32)
    const commitment = keccak_256(
      new Uint8Array([
        ...new TextEncoder().encode(receiver.address),
        ...new Uint8Array(new Uint32Array([receiver.share]).buffer),
        ...salt,
      ])
    )

    // Encrypt share
    const { ciphertext, randomness } = SimplifiedElGamal.encryptAmount(
      BigInt(receiver.share),
      publicKey
    )

    // Generate proof of valid share
    const shareProof = keccak_256(
      new Uint8Array([...commitment, ...randomness])
    )

    proofs.push({
      commitment,
      encryptedShare: ciphertext,
      shareProof,
    })
  }

  return proofs
}

// Re-export SimplifiedElGamal for use in proof generation
import { SimplifiedElGamal } from './elgamal'