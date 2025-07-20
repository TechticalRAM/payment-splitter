import { PublicKey } from '@solana/web3.js'

export interface ElGamalPublicKey {
  point: Uint8Array // 32 bytes
}

export interface ElGamalCiphertext {
  c1: Uint8Array // 32 bytes
  c2: Uint8Array // 32 bytes
}

export interface RangeProof {
  commitmentA: Uint8Array // 32 bytes
  commitmentB: Uint8Array // 32 bytes
  challenge: Uint8Array // 32 bytes
  responseR: Uint8Array // 32 bytes
  responseV: Uint8Array // 32 bytes
}

export interface PaymentProof {
  commitment: Uint8Array // 32 bytes
  challenge: Uint8Array // 32 bytes
  response: Uint8Array // 32 bytes
}

export interface EncryptedAmount {
  ciphertext: ElGamalCiphertext
  proof: RangeProof
}

export interface StealthAddress {
  pubkey: PublicKey
  viewTag: Uint8Array // 8 bytes
  encryptedAmount: ElGamalCiphertext
}

export enum PrivacyMode {
  AmountsOnly = 'amountsOnly',
  AmountsAndReceivers = 'amountsAndReceivers',
  FullPrivacy = 'fullPrivacy',
}

export enum DecryptionMode {
  Authority = 'authority',
  Threshold = 'threshold',
  Timelock = 'timelock',
}

export interface ZkReceiverInput {
  commitment: Uint8Array // 32 bytes
  share: number
}

export interface PrivatePaymentParams {
  encryptedAmount: EncryptedAmount
  transferSignature: Uint8Array // 64 bytes
}

export interface DistributePrivateParams {
  decryptionKey?: Uint8Array // 32 bytes - for authority mode
  decryptionShares: Uint8Array[] // for threshold mode
  useStealthAddresses: boolean
}