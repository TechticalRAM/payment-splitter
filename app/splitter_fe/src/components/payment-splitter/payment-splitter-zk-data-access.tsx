import { getPaymentSplitterProgram, getPaymentSplitterProgramId } from '@project/anchor'
import { useConnection } from '@solana/wallet-adapter-react'
import { Cluster, PublicKey, SystemProgram, SYSVAR_RENT_PUBKEY } from '@solana/web3.js'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useCluster } from '@/components/cluster/cluster-data-access'
import { useAnchorProvider } from '@/components/solana/use-anchor-provider'
import { useTransactionToast } from '@/components/use-transaction-toast'
import { toast } from 'sonner'
import { TOKEN_PROGRAM_ID, getAssociatedTokenAddress, createAssociatedTokenAccountInstruction } from '@solana/spl-token'
import { BN } from '@coral-xyz/anchor'
import {
  SimplifiedElGamal,
  generateRangeProof,
  generatePaymentProof,
  generateMockTransferSignature,
  createReceiverCommitment,
  generateReceiverProofs,
  PrivacyMode,
  DecryptionMode,
  ZkReceiverInput,
  PrivatePaymentParams,
  DistributePrivateParams,
} from '@/lib/crypto'
import { ReceiverStorage, StoredReceiver } from '@/lib/storage/receiver-storage'

export interface ZkReceiverInfo {
  address: string
  share: number
  commitment?: Uint8Array
}

export interface InitializeZkParams {
  tokenMint: PublicKey
  receivers: ZkReceiverInfo[]
  privacyMode: PrivacyMode
  decryptionMode: DecryptionMode
  decryptionThreshold?: number
  decryptionAuthorities?: PublicKey[]
}

export function useZkPaymentSplitterProgram() {
  const { connection } = useConnection()
  const { cluster } = useCluster()
  const transactionToast = useTransactionToast()
  const provider = useAnchorProvider()
  const programId = useMemo(() => getPaymentSplitterProgramId(cluster.network as Cluster), [cluster])
  const program = useMemo(() => getPaymentSplitterProgram(provider, programId), [provider, programId])

  const zkAccounts = useQuery({
    queryKey: ['zk-payment-splitter', 'all', { cluster }],
    queryFn: () => program.account.zkPaymentSplitter.all(),
  })

  const initializeZk = useMutation({
    mutationKey: ['zk-payment-splitter', 'initialize', { cluster }],
    mutationFn: async (params: InitializeZkParams) => {
      if (!provider.wallet.publicKey) throw new Error('Wallet not connected')

      // Validate shares sum to 10000
      const totalShares = params.receivers.reduce((sum, r) => sum + r.share, 0)
      if (totalShares !== 10000) {
        throw new Error('Receiver shares must sum to 10000 (100%)')
      }

      // Show progress toast
      const toastId = toast.loading('Preparing ZK payment splitter...')

      try {
        // Generate receiver commitments
        const zkReceivers = params.receivers.map(receiver => {
          const commitment = receiver.commitment || createReceiverCommitment(
            receiver.address,
            receiver.share
          )
          return {
            commitment: Array.from(commitment),
            share: receiver.share,
          }
        })

        // Derive ZK payment splitter PDA
        const [zkPaymentSplitter] = PublicKey.findProgramAddressSync(
          [
            Buffer.from('zk_payment_splitter'),
            provider.wallet.publicKey.toBuffer(),
            params.tokenMint.toBuffer(),
          ],
          programId
        )

        // Derive escrow account PDA
        const [escrowAccount] = PublicKey.findProgramAddressSync(
          [Buffer.from('escrow'), zkPaymentSplitter.toBuffer()],
          programId
        )

        toast.loading('Creating ZK payment splitter on-chain...', { id: toastId })

        const tx = await program.methods
          .initializeZk({
            receivers: zkReceivers,
            privacyMode: { [params.privacyMode]: {} },
            decryptionMode: { [params.decryptionMode]: {} },
            decryptionThreshold: params.decryptionThreshold || 0,
            decryptionAuthorities: params.decryptionAuthorities || [],
          })
          .accounts({
            authority: provider.wallet.publicKey,
            zkPaymentSplitter,
            tokenMint: params.tokenMint,
            escrowAccount,
            systemProgram: SystemProgram.programId,
            tokenProgram: TOKEN_PROGRAM_ID,
          })
          .rpc()

        toast.success('ZK payment splitter created!', { id: toastId })
        return tx
      } catch (error) {
        toast.error('Failed to create ZK payment splitter', { id: toastId })
        throw error
      }
    },
    onSuccess: async (signature, variables) => {
      transactionToast(signature)
      
      // Store receiver mappings for later distribution
      try {
        const [zkPaymentSplitter] = PublicKey.findProgramAddressSync(
          [
            Buffer.from('zk_payment_splitter'),
            provider.wallet.publicKey!.toBuffer(),
            variables.tokenMint.toBuffer(),
          ],
          programId
        )
        
        const storedReceivers: StoredReceiver[] = variables.receivers.map(r => ({
          address: r.address,
          share: r.share,
          commitment: r.commitment ? Buffer.from(r.commitment).toString('hex') : undefined
        }))
        
        ReceiverStorage.storeReceivers(zkPaymentSplitter.toString(), storedReceivers)
        toast.success('Receiver information saved locally for distribution')
      } catch (error) {
        console.error('Failed to store receiver mappings:', error)
        toast.warning('Failed to save receiver information locally. You may need to manually track receiver addresses.')
      }
      
      await zkAccounts.refetch()
    },
    onError: (error) => {
      console.error('Failed to initialize ZK payment splitter:', error)
    },
  })

  return {
    program,
    programId,
    zkAccounts,
    initializeZk,
  }
}

export function useZkPaymentSplitterAccount({ account }: { account: PublicKey }) {
  const { cluster } = useCluster()
  const transactionToast = useTransactionToast()
  const { program, zkAccounts } = useZkPaymentSplitterProgram()
  const provider = useAnchorProvider()
  const { connection } = useConnection()

  const accountQuery = useQuery({
    queryKey: ['zk-payment-splitter', 'fetch', { cluster, account }],
    queryFn: () => program.account.zkPaymentSplitter.fetch(account),
  })

  const receivePrivatePayment = useMutation({
    mutationKey: ['zk-payment-splitter', 'receive-private', { cluster, account }],
    mutationFn: async (amount: number) => {
      if (!provider.wallet.publicKey || !accountQuery.data) {
        throw new Error('Wallet not connected or account not loaded')
      }

      const toastId = toast.loading('Encrypting payment amount...')

      try {
        // Convert amount to smallest unit
        const amountInSmallestUnit = BigInt(Math.floor(amount * 1e9))

        // Encrypt the amount
        const { ciphertext, randomness } = SimplifiedElGamal.encryptAmount(
          amountInSmallestUnit,
          accountQuery.data.elgamalPubkey
        )

        toast.loading('Generating zero-knowledge proof...', { id: toastId })

        // Generate range proof
        const rangeProof = await generateRangeProof(
          amountInSmallestUnit,
          randomness,
          accountQuery.data.elgamalPubkey,
          BigInt(0),
          BigInt(1_000_000_000_000) // Max amount
        )

        // Generate mock transfer signature (in production, use actual tx signature)
        const transferSignature = generateMockTransferSignature()

        // Generate payment proof
        const paymentProof = await generatePaymentProof(
          amountInSmallestUnit,
          transferSignature,
          ciphertext
        )

        // Prepare encrypted amount parameter
        const encryptedAmount = {
          ciphertext: {
            c1: Array.from(ciphertext.c1),
            c2: Array.from(ciphertext.c2),
          },
          proof: {
            commitmentA: Array.from(rangeProof.commitmentA),
            commitmentB: Array.from(rangeProof.commitmentB),
            challenge: Array.from(rangeProof.challenge),
            responseR: Array.from(rangeProof.responseR),
            responseV: Array.from(rangeProof.responseV),
          },
        }

        const params: PrivatePaymentParams = {
          encryptedAmount,
          transferSignature: Array.from(transferSignature),
        }

        // Get token accounts
        const payerTokenAccount = await getAssociatedTokenAddress(
          accountQuery.data.tokenMint,
          provider.wallet.publicKey
        )

        // Check if payer token account exists
        const payerTokenAccountInfo = await connection.getAccountInfo(payerTokenAccount)
        
        const instructions = []
        
        // Create associated token account if it doesn't exist
        if (!payerTokenAccountInfo) {
          instructions.push(
            createAssociatedTokenAccountInstruction(
              provider.wallet.publicKey,
              payerTokenAccount,
              provider.wallet.publicKey,
              accountQuery.data.tokenMint
            )
          )
        }

        toast.loading('Submitting private payment...', { id: toastId })

        // Find encrypted contribution PDA
        const [encryptedContribution] = PublicKey.findProgramAddressSync(
          [
            Buffer.from('encrypted_contribution'),
            account.toBuffer(),
            provider.wallet.publicKey.toBuffer(),
            new BN(accountQuery.data.totalReceived.toString()).toArrayLike(Buffer, 'le', 8),
          ],
          program.programId
        )

        // Submit the transaction
        const tx = await program.methods
          .receivePrivatePayment(params)
          .accounts({
            payer: provider.wallet.publicKey,
            payerTokenAccount,
            zkPaymentSplitter: account,
            escrowAccount: accountQuery.data.escrowAccount,
            encryptedContribution,
            tokenProgram: TOKEN_PROGRAM_ID,
            systemProgram: SystemProgram.programId,
          })
          .preInstructions(instructions)
          .rpc()

        toast.success('Private payment sent!', { id: toastId })
        return tx
      } catch (error) {
        toast.error('Failed to send private payment', { id: toastId })
        throw error
      }
    },
    onSuccess: async (tx) => {
      transactionToast(tx)
      await accountQuery.refetch()
    },
    onError: (error) => {
      console.error('Failed to receive private payment:', error)
    },
  })

  const distributePrivate = useMutation({
    mutationKey: ['zk-payment-splitter', 'distribute-private', { cluster, account }],
    mutationFn: async (params?: { useStealthAddresses?: boolean }) => {
      if (!provider.wallet.publicKey || !accountQuery.data) {
        throw new Error('Wallet not connected or account not loaded')
      }

      const toastId = toast.loading('Preparing private distribution...')

      try {
        // Prepare distribution parameters based on decryption mode
        let distributeParams: DistributePrivateParams = {
          decryptionShares: [],
          useStealthAddresses: params?.useStealthAddresses || false,
        }

        // For authority mode, we would provide the decryption key
        // For this demo, we'll use empty parameters
        if (accountQuery.data.decryptionMode.authority) {
          // In production, get the actual decryption key
          distributeParams.decryptionKey = new Array(32).fill(0)
        }

        toast.loading('Distributing payments privately...', { id: toastId })

        // Get receiver token accounts from stored mappings
        const storedReceivers = ReceiverStorage.getReceivers(account.toString())
        
        if (!storedReceivers || storedReceivers.length === 0) {
          toast.error('Receiver information not found. Please ensure you have the receiver addresses saved.', { id: toastId })
          throw new Error('Receiver mappings not found in local storage')
        }
        
        if (storedReceivers.length !== accountQuery.data.receivers.length) {
          toast.error('Stored receiver count does not match on-chain data', { id: toastId })
          throw new Error('Receiver count mismatch')
        }
        
        const remainingAccounts = await Promise.all(
          storedReceivers.map(async (storedReceiver) => {
            const receiverAddress = new PublicKey(storedReceiver.address)
            
            const tokenAccount = await getAssociatedTokenAddress(
              accountQuery.data.tokenMint,
              receiverAddress
            )
            
            return {
              pubkey: tokenAccount,
              isWritable: true,
              isSigner: false,
            }
          })
        )

        const tx = await program.methods
          .distributePrivate(distributeParams)
          .accounts({
            authority: provider.wallet.publicKey,
            zkPaymentSplitter: account,
            escrowAccount: accountQuery.data.escrowAccount,
            tokenProgram: TOKEN_PROGRAM_ID,
            systemProgram: SystemProgram.programId,
          })
          .remainingAccounts(remainingAccounts)
          .rpc()

        toast.success('Private distribution complete!', { id: toastId })
        return tx
      } catch (error) {
        toast.error('Failed to distribute privately', { id: toastId })
        throw error
      }
    },
    onSuccess: async (tx) => {
      transactionToast(tx)
      await accountQuery.refetch()
    },
    onError: (error) => {
      console.error('Failed to distribute private payments:', error)
    },
  })

  return {
    accountQuery,
    receivePrivatePayment,
    distributePrivate,
    // Add compatibility methods for the UI
    receivePayment: receivePrivatePayment,
    sendPayment: distributePrivate,
  }
}