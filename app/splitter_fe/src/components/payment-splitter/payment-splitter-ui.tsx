import { PublicKey } from '@solana/web3.js'
import { useState } from 'react'
import { ExplorerLink } from '@/components/cluster/cluster-ui'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ellipsify } from '@/lib/utils'
import { usePaymentSplitterProgram, usePaymentSplitterAccount, Receiver } from './payment-splitter-data-access'
import { useZkPaymentSplitterProgram, useZkPaymentSplitterAccount } from './payment-splitter-zk-data-access'
import { useWallet } from '@solana/wallet-adapter-react'
import { Trash2, Shield, Info } from 'lucide-react'
import { PrivacyBadge } from './PrivacyBadge'
import { PrivatePaymentForm } from './PrivatePaymentForm'
import { ReceiverStorage } from '@/lib/storage/receiver-storage'
import { Alert, AlertDescription } from '@/components/ui/alert'

export function PaymentSplitterCreate() {
  const { initialize } = usePaymentSplitterProgram()
  const [tokenMint, setTokenMint] = useState('')
  const [receivers, setReceivers] = useState<Receiver[]>([
    { address: PublicKey.default, share: 5000 }
  ])

  const handleAddReceiver = () => {
    setReceivers([...receivers, { address: PublicKey.default, share: 0 }])
  }

  const handleRemoveReceiver = (index: number) => {
    setReceivers(receivers.filter((_, i) => i !== index))
  }

  const handleReceiverChange = (index: number, field: 'address' | 'share', value: string) => {
    const newReceivers = [...receivers]
    if (field === 'address') {
      try {
        newReceivers[index].address = new PublicKey(value)
      } catch {
        // Invalid public key, will be validated on submit
      }
    } else {
      newReceivers[index].share = parseInt(value) || 0
    }
    setReceivers(newReceivers)
  }

  const totalShares = receivers.reduce((sum, r) => sum + r.share, 0)
  const isValid = totalShares === 10000 && tokenMint && receivers.length > 0

  const handleSubmit = async () => {
    try {
      const mint = new PublicKey(tokenMint)
      const validReceivers = receivers.map(r => ({
        address: r.address,
        share: r.share
      }))
      
      await initialize.mutateAsync({ tokenMint: mint, receivers: validReceivers })
      
      // Reset form
      setTokenMint('')
      setReceivers([{ address: PublicKey.default, share: 5000 }])
    } catch (error) {
      // Error handled in mutation
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Create Payment Splitter</CardTitle>
        <CardDescription>
          Set up a new payment splitter with multiple receivers and their share percentages
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <Label htmlFor="tokenMint">Token Mint Address</Label>
          <Input
            id="tokenMint"
            value={tokenMint}
            onChange={(e) => setTokenMint(e.target.value)}
            placeholder="Enter SPL token mint address"
          />
        </div>

        <div className="space-y-2">
          <Label>Receivers</Label>
          {receivers.map((receiver, index) => (
            <div key={index} className="flex gap-2">
              <Input
                placeholder="Receiver wallet address"
                onChange={(e) => handleReceiverChange(index, 'address', e.target.value)}
                className="flex-1"
              />
              <Input
                type="number"
                placeholder="Share"
                value={receiver.share}
                onChange={(e) => handleReceiverChange(index, 'share', e.target.value)}
                className="w-24"
              />
              <span className="text-sm self-center">
                {((receiver.share / 10000) * 100).toFixed(2)}%
              </span>
              {receivers.length > 1 && (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleRemoveReceiver(index)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
            </div>
          ))}
          
          <Button onClick={handleAddReceiver} variant="outline" className="w-full">
            Add Receiver
          </Button>
          
          <div className="text-sm text-muted-foreground">
            Total shares: {totalShares} / 10000 ({((totalShares / 10000) * 100).toFixed(2)}%)
            {totalShares !== 10000 && (
              <span className="text-red-500 ml-2">Must equal 100%</span>
            )}
          </div>
        </div>

        <Button
          onClick={handleSubmit}
          disabled={!isValid || initialize.isPending}
          className="w-full"
        >
          Create Payment Splitter {initialize.isPending && '...'}
        </Button>
      </CardContent>
    </Card>
  )
}

export function PaymentSplitterList() {
  const { accounts, getProgramAccount } = usePaymentSplitterProgram()
  const { zkAccounts } = useZkPaymentSplitterProgram()

  if (getProgramAccount.isLoading) {
    return <span className="loading loading-spinner loading-lg"></span>
  }
  if (!getProgramAccount.data?.value) {
    return (
      <div className="alert alert-info flex justify-center">
        <span>Program account not found. Make sure you have deployed the program and are on the correct cluster.</span>
      </div>
    )
  }
  
  const publicSplitters = accounts.data || []
  const zkSplitters = zkAccounts.data || []
  const totalSplitters = publicSplitters.length + zkSplitters.length
  
  return (
    <div className={'space-y-6'}>
      {accounts.isLoading || zkAccounts.isLoading ? (
        <span className="loading loading-spinner loading-lg"></span>
      ) : totalSplitters > 0 ? (
        <div className="grid gap-4">
          {/* Public splitters */}
          {publicSplitters.map((account) => (
            <PaymentSplitterCard 
              key={account.publicKey.toString()} 
              account={account.publicKey}
              isZk={false}
            />
          ))}
          {/* ZK splitters */}
          {zkSplitters.map((account) => (
            <PaymentSplitterCard 
              key={account.publicKey.toString()} 
              account={account.publicKey}
              isZk={true}
            />
          ))}
        </div>
      ) : (
        <div className="text-center">
          <h2 className={'text-2xl'}>No payment splitters</h2>
          No payment splitters found. Create one above to get started.
        </div>
      )}
    </div>
  )
}

function PaymentSplitterCard({ account, isZk }: { account: PublicKey; isZk: boolean }) {
  const publicHooks = usePaymentSplitterAccount({ account })
  const zkHooks = useZkPaymentSplitterAccount({ account })
  const { publicKey } = useWallet()
  const [paymentAmount, setPaymentAmount] = useState('')
  const [showPrivatePayment, setShowPrivatePayment] = useState(false)

  // Use appropriate hooks based on type
  const { accountQuery, receivePayment, sendPayment } = isZk ? zkHooks : publicHooks
  
  const data = accountQuery.data
  const isAuthority = publicKey && data && publicKey.equals(data.authority)
  const escrowBalance = data ? Number(data.totalReceived) - Number(data.totalDistributed) : 0

  const handleReceivePayment = async () => {
    const amount = parseFloat(paymentAmount)
    if (amount > 0) {
      await receivePayment.mutateAsync(amount * 1e9) // Convert to smallest unit
      setPaymentAmount('')
    }
  }

  return accountQuery.isLoading ? (
    <span className="loading loading-spinner loading-lg"></span>
  ) : data ? (
    <Card className={isZk ? "border-primary/20" : ""}>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span className="flex items-center gap-2">
            {isZk && <Shield className="h-5 w-5 text-primary" />}
            Payment Splitter
          </span>
          {isZk && data && 'privacyConfig' in data && (
            <PrivacyBadge 
              privacyMode={(data as any).privacyConfig.mode} 
              decryptionMode={(data as any).privacyConfig.decryptionMode}
              size="sm"
            />
          )}
        </CardTitle>
        <CardDescription>
          <div className="space-y-1">
            <div>Account: <ExplorerLink path={`account/${account}`} label={ellipsify(account.toString())} /></div>
            <div>Authority: <ExplorerLink path={`account/${data.authority}`} label={ellipsify(data.authority.toString())} /></div>
            <div>Token: <ExplorerLink path={`account/${data.tokenMint}`} label={ellipsify(data.tokenMint.toString())} /></div>
          </div>
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <div className="text-muted-foreground">Total Received</div>
            <div className="font-semibold">{(Number(data.totalReceived) / 1e9).toFixed(4)}</div>
          </div>
          <div>
            <div className="text-muted-foreground">Total Distributed</div>
            <div className="font-semibold">{(Number(data.totalDistributed) / 1e9).toFixed(4)}</div>
          </div>
          <div>
            <div className="text-muted-foreground">Escrow Balance</div>
            <div className="font-semibold">{(escrowBalance / 1e9).toFixed(4)}</div>
          </div>
          <div>
            <div className="text-muted-foreground">Receivers</div>
            <div className="font-semibold">{data.receivers.length}</div>
          </div>
        </div>

        <div>
          <h4 className="text-sm font-medium mb-2">Receivers</h4>
          <div className="space-y-1">
            {data.receivers.map((receiver, index) => {
              // Handle both public and ZK receiver types
              const isPublicReceiver = 'address' in receiver
              return (
                <div key={index} className="flex justify-between text-sm">
                  {isPublicReceiver ? (
                    <>
                      <ExplorerLink
                        path={`account/${receiver.address}`}
                        label={ellipsify(receiver.address.toString())}
                      />
                      <span>{((receiver.share / 10000) * 100).toFixed(2)}%</span>
                    </>
                  ) : (
                    <>
                      <span className="text-muted-foreground flex items-center gap-1">
                        <Shield className="h-3 w-3" />
                        Hidden Receiver {index + 1}
                      </span>
                      <span className="text-muted-foreground">Hidden</span>
                    </>
                  )}
                </div>
              )
            })}
          </div>
        </div>

        <div className="space-y-2">
          {isZk ? (
            <>
              <div className="flex gap-2">
                <Button
                  onClick={() => setShowPrivatePayment(!showPrivatePayment)}
                  variant={showPrivatePayment ? "default" : "outline"}
                  className="flex items-center gap-2"
                >
                  <Shield className="h-4 w-4" />
                  {showPrivatePayment ? "Hide Private Payment" : "Send Private Payment"}
                </Button>
              </div>
              
              {showPrivatePayment && (
                <PrivatePaymentForm
                  account={account}
                  onSuccess={() => setShowPrivatePayment(false)}
                />
              )}
            </>
          ) : (
            <div className="flex gap-2">
              <Input
                type="number"
                placeholder="Amount to send"
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
                className="flex-1"
              />
              <Button
                onClick={handleReceivePayment}
                disabled={!paymentAmount || receivePayment.isPending}
              >
                Send Payment
              </Button>
            </div>
          )}

          {isAuthority && escrowBalance > 0 && (
            <>
              {isZk && (
                <Alert className="mb-2">
                  <Info className="h-4 w-4" />
                  <AlertDescription>
                    {ReceiverStorage.getReceivers(account.toString()) 
                      ? "Receiver addresses found in local storage ✓" 
                      : "⚠️ Receiver addresses not found. Distribution will fail without stored receiver mappings."}
                  </AlertDescription>
                </Alert>
              )}
              <Button
                onClick={() => sendPayment.mutateAsync()}
                disabled={sendPayment.isPending || (isZk && !ReceiverStorage.getReceivers(account.toString()))}
                className="w-full"
                variant="outline"
              >
                Distribute Payments {sendPayment.isPending && '...'}
              </Button>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  ) : null
}