import { useState } from 'react'
import { PublicKey } from '@solana/web3.js'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Lock, Loader2, CheckCircle, AlertCircle } from 'lucide-react'
import { useZkPaymentSplitterAccount } from './payment-splitter-zk-data-access'
import { simulateProofGeneration } from '@/lib/crypto'

interface PrivatePaymentFormProps {
  account: PublicKey
  tokenSymbol?: string
  onSuccess?: () => void
}

export function PrivatePaymentForm({
  account,
  tokenSymbol = 'tokens',
  onSuccess,
}: PrivatePaymentFormProps) {
  const { receivePrivatePayment, accountQuery } = useZkPaymentSplitterAccount({
    account,
  })
  
  const [amount, setAmount] = useState('')
  const [proofProgress, setProofProgress] = useState(0)
  const [proofStatus, setProofStatus] = useState<'idle' | 'encrypting' | 'proving' | 'submitting' | 'success' | 'error'>('idle')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    const paymentAmount = parseFloat(amount)
    if (!paymentAmount || paymentAmount <= 0) return

    try {
      setProofStatus('encrypting')
      setProofProgress(20)
      
      // Simulate encryption time
      await simulateProofGeneration(500)
      
      setProofStatus('proving')
      setProofProgress(50)
      
      // The actual proof generation happens in the mutation
      await receivePrivatePayment.mutateAsync(paymentAmount)
      
      setProofStatus('success')
      setProofProgress(100)
      
      // Reset form after success
      setTimeout(() => {
        setAmount('')
        setProofStatus('idle')
        setProofProgress(0)
        onSuccess?.()
      }, 2000)
      
    } catch (error) {
      setProofStatus('error')
      console.error('Failed to send private payment:', error)
    }
  }

  const isLoading = proofStatus !== 'idle' && proofStatus !== 'success' && proofStatus !== 'error'

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Lock className="h-5 w-5" />
          Private Payment
        </CardTitle>
        <CardDescription>
          Your payment amount will be encrypted and hidden from public view
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="amount">Amount to Send</Label>
            <Input
              id="amount"
              type="number"
              step="0.000001"
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              disabled={isLoading}
              className="text-lg"
            />
            <p className="text-sm text-muted-foreground mt-1">
              Amount in {tokenSymbol}
            </p>
          </div>

          {proofStatus !== 'idle' && (
            <div className="space-y-3">
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span>Proof Generation Progress</span>
                  <span>{Math.round(proofProgress)}%</span>
                </div>
                <Progress value={proofProgress} className="h-2" />
              </div>

              {proofStatus === 'encrypting' && (
                <Alert>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <AlertDescription>
                    Encrypting payment amount...
                  </AlertDescription>
                </Alert>
              )}

              {proofStatus === 'proving' && (
                <Alert>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <AlertDescription>
                    Generating zero-knowledge proof...
                  </AlertDescription>
                </Alert>
              )}

              {proofStatus === 'submitting' && (
                <Alert>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <AlertDescription>
                    Submitting transaction to blockchain...
                  </AlertDescription>
                </Alert>
              )}

              {proofStatus === 'success' && (
                <Alert className="border-green-500 bg-green-50 dark:bg-green-950">
                  <CheckCircle className="h-4 w-4 text-green-600" />
                  <AlertDescription className="text-green-600">
                    Private payment sent successfully!
                  </AlertDescription>
                </Alert>
              )}

              {proofStatus === 'error' && (
                <Alert className="border-red-500 bg-red-50 dark:bg-red-950">
                  <AlertCircle className="h-4 w-4 text-red-600" />
                  <AlertDescription className="text-red-600">
                    Failed to send private payment. Please try again.
                  </AlertDescription>
                </Alert>
              )}
            </div>
          )}

          <Button
            type="submit"
            disabled={!amount || isLoading}
            className="w-full"
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Processing Private Payment...
              </>
            ) : (
              'Send Private Payment'
            )}
          </Button>

          <div className="text-xs text-muted-foreground space-y-1">
            <p>• Your payment amount will be encrypted using ElGamal encryption</p>
            <p>• Zero-knowledge proofs ensure validity without revealing the amount</p>
            <p>• Only authorized parties can decrypt the final total</p>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

