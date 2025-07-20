// Here we export some useful types and functions for interacting with the Anchor program.
import { AnchorProvider, Program } from '@coral-xyz/anchor'
import { Cluster, PublicKey } from '@solana/web3.js'
import PaymentSplitterIDL from '../../../../target/idl/payment_splitter.json'
import type { PaymentSplitter } from '../../../../target/types/payment_splitter'

// Re-export the generated IDL and type
export { PaymentSplitter, PaymentSplitterIDL }

// The programId is imported from the program IDL.
export const PAYMENT_SPLITTER_PROGRAM_ID = new PublicKey(PaymentSplitterIDL.address)

// This is a helper function to get the Payment Splitter Anchor program.
export function getPaymentSplitterProgram(provider: AnchorProvider, address?: PublicKey): Program<PaymentSplitter> {
  return new Program({ ...PaymentSplitterIDL, address: address ? address.toBase58() : PaymentSplitterIDL.address } as PaymentSplitter, provider)
}

// This is a helper function to get the program ID for the Payment Splitter program depending on the cluster.
export function getPaymentSplitterProgramId(cluster: Cluster) {
  switch (cluster) {
    case 'devnet':
    case 'testnet':
    case 'mainnet-beta':
    default:
      return PAYMENT_SPLITTER_PROGRAM_ID
  }
}