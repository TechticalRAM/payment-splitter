import { getPaymentSplitterProgram, getPaymentSplitterProgramId, PaymentSplitter } from '@project/anchor'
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

export interface Receiver {
  address: PublicKey
  share: number
}

export function usePaymentSplitterProgram() {
  const { connection } = useConnection()
  const { cluster } = useCluster()
  const transactionToast = useTransactionToast()
  const provider = useAnchorProvider()
  const programId = useMemo(() => getPaymentSplitterProgramId(cluster.network as Cluster), [cluster])
  const program = useMemo(() => getPaymentSplitterProgram(provider, programId), [provider, programId])

  const accounts = useQuery({
    queryKey: ['payment-splitter', 'all', { cluster }],
    queryFn: () => program.account.paymentSplitter.all(),
  })

  const getProgramAccount = useQuery({
    queryKey: ['get-program-account', { cluster }],
    queryFn: () => connection.getParsedAccountInfo(programId),
  })

  const initialize = useMutation({
    mutationKey: ['payment-splitter', 'initialize', { cluster }],
    mutationFn: async ({ tokenMint, receivers }: { tokenMint: PublicKey; receivers: Receiver[] }) => {
      if (!provider.wallet.publicKey) throw new Error('Wallet not connected')

      // Validate shares sum to 10000
      const totalShares = receivers.reduce((sum, r) => sum + r.share, 0)
      if (totalShares !== 10000) {
        throw new Error('Receiver shares must sum to 10000 (100%)')
      }

      // Derive payment splitter PDA
      const [paymentSplitter] = PublicKey.findProgramAddressSync(
        [
          Buffer.from('payment_splitter'),
          provider.wallet.publicKey.toBuffer(),
          tokenMint.toBuffer(),
        ],
        programId
      )

      // Derive escrow account PDA
      const [escrowAccount] = PublicKey.findProgramAddressSync(
        [Buffer.from('escrow'), paymentSplitter.toBuffer()],
        programId
      )

      return program.methods
        .initialize(receivers)
        .accounts({
          authority: provider.wallet.publicKey,
          paymentSplitter,
          tokenMint,
          escrowAccount,
          systemProgram: SystemProgram.programId,
          tokenProgram: TOKEN_PROGRAM_ID,
          rent: SYSVAR_RENT_PUBKEY,
        })
        .rpc()
    },
    onSuccess: async (signature) => {
      transactionToast(signature)
      await accounts.refetch()
    },
    onError: (error) => {
      toast.error(`Failed to initialize payment splitter: ${error.message}`)
    },
  })

  return {
    program,
    programId,
    accounts,
    getProgramAccount,
    initialize,
  }
}

export function usePaymentSplitterAccount({ account }: { account: PublicKey }) {
  const { cluster } = useCluster()
  const transactionToast = useTransactionToast()
  const { program, accounts } = usePaymentSplitterProgram()
  const provider = useAnchorProvider()
  const { connection } = useConnection()

  const accountQuery = useQuery({
    queryKey: ['payment-splitter', 'fetch', { cluster, account }],
    queryFn: () => program.account.paymentSplitter.fetch(account),
  })

  const receivePayment = useMutation({
    mutationKey: ['payment-splitter', 'receive', { cluster, account }],
    mutationFn: async (amount: number) => {
      if (!provider.wallet.publicKey || !accountQuery.data) {
        throw new Error('Wallet not connected or account not loaded')
      }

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

      // Convert amount to BN
      const amountBN = new BN(amount)

      // Add the receive payment instruction
      const tx = await program.methods
        .receivePayment(amountBN)
        .accounts({
          payer: provider.wallet.publicKey,
          payerTokenAccount,
          paymentSplitter: account,
          escrowAccount: accountQuery.data.escrowAccount,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .preInstructions(instructions)
        .rpc()

      return tx
    },
    onSuccess: async (tx) => {
      transactionToast(tx)
      await accountQuery.refetch()
    },
    onError: (error) => {
      toast.error(`Failed to receive payment: ${error.message}`)
    },
  })

  const sendPayment = useMutation({
    mutationKey: ['payment-splitter', 'send', { cluster, account }],
    mutationFn: async () => {
      if (!provider.wallet.publicKey || !accountQuery.data) {
        throw new Error('Wallet not connected or account not loaded')
      }

      // Verify the current user is the authority
      if (!provider.wallet.publicKey.equals(accountQuery.data.authority)) {
        throw new Error('Only the authority can distribute payments')
      }

      const instructions = []
      
      // Create receiver token accounts if they don't exist
      for (const receiver of accountQuery.data.receivers) {
        const receiverTokenAccount = await getAssociatedTokenAddress(
          accountQuery.data.tokenMint,
          receiver.address
        )
        
        const receiverTokenAccountInfo = await connection.getAccountInfo(receiverTokenAccount)
        
        if (!receiverTokenAccountInfo) {
          instructions.push(
            createAssociatedTokenAccountInstruction(
              provider.wallet.publicKey,
              receiverTokenAccount,
              receiver.address,
              accountQuery.data.tokenMint
            )
          )
        }
      }

      return program.methods
        .sendPayment()
        .accounts({
          authority: provider.wallet.publicKey,
          paymentSplitter: account,
          escrowAccount: accountQuery.data.escrowAccount,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .remainingAccounts(
          await Promise.all(
            accountQuery.data.receivers.map(async (receiver) => {
              const tokenAccount = await getAssociatedTokenAddress(
                accountQuery.data.tokenMint,
                receiver.address
              )
              return {
                pubkey: tokenAccount,
                isWritable: true,
                isSigner: false,
              }
            })
          )
        )
        .preInstructions(instructions)
        .rpc()
    },
    onSuccess: async (tx) => {
      transactionToast(tx)
      await accountQuery.refetch()
    },
    onError: (error) => {
      toast.error(`Failed to distribute payments: ${error.message}`)
    },
  })

  return {
    accountQuery,
    receivePayment,
    sendPayment,
  }
}