import { useWallet } from '@solana/wallet-adapter-react'
import { WalletButton } from '@/components/solana/solana-provider'
import { ExplorerLink } from '@/components/cluster/cluster-ui'
import { AppHero } from '@/components/app-hero'
import { ellipsify } from '@/lib/utils'
import { usePaymentSplitterProgram } from './payment-splitter-data-access'
import { PaymentSplitterList } from './payment-splitter-ui'
import { PaymentSplitterZkCreate } from './PaymentSplitterZkCreate'

export default function PaymentSplitterFeature() {
  const { publicKey } = useWallet()
  const { programId } = usePaymentSplitterProgram()

  return publicKey ? (
    <div>
      <AppHero
        title="Payment Splitter"
        subtitle={
          'Create a payment splitter to automatically distribute SPL token payments among multiple receivers. Now with optional privacy features using zero-knowledge proofs to hide amounts and receivers.'
        }
      >
        <p className="mb-6">
          <ExplorerLink path={`account/${programId}`} label={ellipsify(programId.toString())} />
        </p>
        <PaymentSplitterZkCreate />
      </AppHero>
      <PaymentSplitterList />
    </div>
  ) : (
    <div className="max-w-4xl mx-auto">
      <div className="hero py-[64px]">
        <div className="hero-content text-center">
          <WalletButton />
        </div>
      </div>
    </div>
  )
}