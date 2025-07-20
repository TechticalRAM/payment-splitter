import { keccak_256 } from '@noble/hashes/sha3'
import { randomBytes } from '@noble/hashes/utils'
import { ElGamalPublicKey, ElGamalCiphertext } from './types'

/**
 * Simplified ElGamal-like encryption for client-side use
 * Note: This is a simplified version that matches the on-chain implementation
 * In production, use proper elliptic curve cryptography
 */

export class SimplifiedElGamal {
  private constructor() {}

  /**
   * Generate a keypair (for demonstration - in production, use secure generation)
   */
  static generateKeypair(): { publicKey: ElGamalPublicKey; secretKey: Uint8Array } {
    // Generate a random secret key
    const secretKey = randomBytes(32)
    
    // Derive public key by hashing the secret (simplified)
    const publicKey: ElGamalPublicKey = {
      point: keccak_256(secretKey),
    }
    
    return { publicKey, secretKey }
  }

  /**
   * Encrypt an amount
   */
  static encryptAmount(
    amount: bigint,
    publicKey: ElGamalPublicKey
  ): { ciphertext: ElGamalCiphertext; randomness: Uint8Array } {
    // Generate randomness
    const randomness = randomBytes(32)
    
    // Create c1 = hash(randomness)
    const c1 = keccak_256(randomness)
    
    // Create c2 = hash(pubkey || randomness || amount)
    const data = new Uint8Array(32 + 32 + 8)
    data.set(publicKey.point, 0)
    data.set(randomness, 32)
    
    // Convert amount to little-endian bytes
    const amountBytes = new Uint8Array(8)
    const dataView = new DataView(amountBytes.buffer)
    dataView.setBigUint64(0, amount, true) // true = little-endian
    data.set(amountBytes, 64)
    
    const c2 = keccak_256(data)
    
    return {
      ciphertext: { c1, c2 },
      randomness,
    }
  }

  /**
   * Add two ciphertexts (simplified homomorphic addition)
   */
  static addCiphertexts(
    a: ElGamalCiphertext,
    b: ElGamalCiphertext
  ): ElGamalCiphertext {
    // Simplified: XOR the ciphertexts
    const c1 = new Uint8Array(32)
    const c2 = new Uint8Array(32)
    
    for (let i = 0; i < 32; i++) {
      c1[i] = a.c1[i] ^ b.c1[i]
      c2[i] = a.c2[i] ^ b.c2[i]
    }
    
    return { c1, c2 }
  }

  /**
   * Generate a commitment to a value
   */
  static generateCommitment(value: bigint, randomness: Uint8Array): Uint8Array {
    const data = new Uint8Array(8 + 32)
    
    // Convert value to little-endian bytes
    const valueBytes = new Uint8Array(8)
    const dataView = new DataView(valueBytes.buffer)
    dataView.setBigUint64(0, value, true)
    
    data.set(valueBytes, 0)
    data.set(randomness, 8)
    
    return keccak_256(data)
  }

  /**
   * Generate a stealth address (one-time address)
   */
  static generateStealthAddress(
    recipientViewKey: ElGamalPublicKey,
    recipientSpendKey: Uint8Array
  ): {
    stealthPubkey: Uint8Array
    ephemeralSecret: Uint8Array
    viewTag: Uint8Array
  } {
    // Generate ephemeral keypair
    const ephemeralSecret = randomBytes(32)
    
    // Derive shared secret
    const sharedSecret = keccak_256(
      new Uint8Array([...recipientViewKey.point, ...ephemeralSecret])
    )
    
    // Derive stealth address
    const stealthData = new Uint8Array(32 + 32)
    stealthData.set(sharedSecret, 0)
    stealthData.set(recipientSpendKey, 32)
    const stealthPubkey = keccak_256(stealthData)
    
    // Generate view tag (first 8 bytes of shared secret)
    const viewTag = sharedSecret.slice(0, 8)
    
    return {
      stealthPubkey,
      ephemeralSecret,
      viewTag,
    }
  }
}

/**
 * Convert a number to a Uint8Array commitment for receivers
 */
export function createReceiverCommitment(
  address: string,
  share: number,
  salt?: Uint8Array
): Uint8Array {
  const actualSalt = salt || randomBytes(32)
  
  // Create data to hash: address + share + salt
  const encoder = new TextEncoder()
  const addressBytes = encoder.encode(address)
  
  const data = new Uint8Array(addressBytes.length + 4 + 32)
  data.set(addressBytes, 0)
  
  // Add share as 4-byte little-endian
  const shareView = new DataView(new ArrayBuffer(4))
  shareView.setUint32(0, share, true)
  data.set(new Uint8Array(shareView.buffer), addressBytes.length)
  
  // Add salt
  data.set(actualSalt, addressBytes.length + 4)
  
  return keccak_256(data)
}