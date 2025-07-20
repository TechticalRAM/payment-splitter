import { PublicKey } from '@solana/web3.js'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Trash2, Plus, Shield, Info } from 'lucide-react'
import { usePaymentSplitterProgram } from './payment-splitter-data-access'
import { useZkPaymentSplitterProgram, ZkReceiverInfo } from './payment-splitter-zk-data-access'
import { PrivacyModeSelector } from './PrivacyModeSelector'
import { PrivacyMode, DecryptionMode, createReceiverCommitment } from '@/lib/crypto'

export function PaymentSplitterZkCreate() {
  const { initialize: initializePublic } = usePaymentSplitterProgram()
  const { initializeZk } = useZkPaymentSplitterProgram()
  
  const [mode, setMode] = useState<'public' | 'private'>('public')
  const [tokenMint, setTokenMint] = useState('')
  const [receivers, setReceivers] = useState<ZkReceiverInfo[]>([
    { address: '', share: 5000 }
  ])
  
  // Privacy settings
  const [privacyMode, setPrivacyMode] = useState<PrivacyMode>(PrivacyMode.AmountsOnly)
  const [decryptionMode, setDecryptionMode] = useState<DecryptionMode>(DecryptionMode.Authority)
  const [decryptionThreshold, setDecryptionThreshold] = useState(2)
  const [decryptionAuthorities, setDecryptionAuthorities] = useState<string[]>([''])

  const handleAddReceiver = () => {
    setReceivers([...receivers, { address: '', share: 0 }])
  }

  const handleRemoveReceiver = (index: number) => {
    setReceivers(receivers.filter((_, i) => i !== index))
  }

  const handleReceiverChange = (index: number, field: 'address' | 'share', value: string) => {
    const newReceivers = [...receivers]
    if (field === 'address') {
      newReceivers[index].address = value
    } else {
      newReceivers[index].share = parseInt(value) || 0
    }
    setReceivers(newReceivers)
  }

  const handleAddAuthority = () => {
    setDecryptionAuthorities([...decryptionAuthorities, ''])
  }

  const handleRemoveAuthority = (index: number) => {
    setDecryptionAuthorities(decryptionAuthorities.filter((_, i) => i !== index))
  }

  const handleAuthorityChange = (index: number, value: string) => {
    const newAuthorities = [...decryptionAuthorities]
    newAuthorities[index] = value
    setDecryptionAuthorities(newAuthorities)
  }

  const totalShares = receivers.reduce((sum, r) => sum + r.share, 0)
  const isValid = totalShares === 10000 && tokenMint && receivers.length > 0 &&
    receivers.every(r => r.address && r.share > 0)

  const handleSubmit = async () => {
    try {
      const mint = new PublicKey(tokenMint)
      
      if (mode === 'public') {
        // Public mode - use existing logic
        const publicReceivers = receivers.map(r => ({
          address: new PublicKey(r.address),
          share: r.share
        }))
        
        await initializePublic.mutateAsync({ 
          tokenMint: mint, 
          receivers: publicReceivers 
        })
      } else {
        // Private mode - use ZK initialization
        const zkReceivers = receivers.map(r => ({
          ...r,
          commitment: privacyMode !== PrivacyMode.AmountsOnly 
            ? createReceiverCommitment(r.address, r.share)
            : undefined
        }))
        
        let authorities: PublicKey[] = []
        if (decryptionMode === DecryptionMode.Threshold) {
          authorities = decryptionAuthorities
            .filter(a => a)
            .map(a => new PublicKey(a))
        }
        
        await initializeZk.mutateAsync({
          tokenMint: mint,
          receivers: zkReceivers,
          privacyMode,
          decryptionMode,
          decryptionThreshold: decryptionMode === DecryptionMode.Threshold ? decryptionThreshold : 0,
          decryptionAuthorities: authorities,
        })
      }
      
      // Reset form
      setTokenMint('')
      setReceivers([{ address: '', share: 5000 }])
      setDecryptionAuthorities([''])
    } catch (error) {
      // Error handled in mutations
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Create Payment Splitter</CardTitle>
        <CardDescription>
          Set up a new payment splitter with optional privacy features
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <Tabs value={mode} onValueChange={(v) => setMode(v as 'public' | 'private')}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="public">Public Mode</TabsTrigger>
            <TabsTrigger value="private" className="flex items-center gap-2">
              <Shield className="h-4 w-4" />
              Private Mode
            </TabsTrigger>
          </TabsList>
          
          <TabsContent value="public" className="space-y-4 mt-6">
            <Alert>
              <Info className="h-4 w-4" />
              <AlertDescription>
                In public mode, all payment amounts and receivers are visible on-chain
              </AlertDescription>
            </Alert>
          </TabsContent>
          
          <TabsContent value="private" className="space-y-4 mt-6">
            <PrivacyModeSelector
              privacyMode={privacyMode}
              onPrivacyModeChange={setPrivacyMode}
              decryptionMode={decryptionMode}
              onDecryptionModeChange={setDecryptionMode}
            />
            
            {decryptionMode === DecryptionMode.Threshold && (
              <div className="space-y-4 border-t pt-4">
                <div>
                  <Label htmlFor="threshold">Decryption Threshold</Label>
                  <Input
                    id="threshold"
                    type="number"
                    min="1"
                    max={decryptionAuthorities.length || 1}
                    value={decryptionThreshold}
                    onChange={(e) => setDecryptionThreshold(parseInt(e.target.value) || 1)}
                  />
                  <p className="text-sm text-muted-foreground mt-1">
                    Number of authorities required to decrypt ({decryptionThreshold} of {decryptionAuthorities.length})
                  </p>
                </div>
                
                <div className="space-y-2">
                  <Label>Decryption Authorities</Label>
                  {decryptionAuthorities.map((authority, index) => (
                    <div key={index} className="flex gap-2">
                      <Input
                        placeholder="Authority wallet address"
                        value={authority}
                        onChange={(e) => handleAuthorityChange(index, e.target.value)}
                        className="flex-1"
                      />
                      {decryptionAuthorities.length > 1 && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleRemoveAuthority(index)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  ))}
                  
                  <Button 
                    onClick={handleAddAuthority} 
                    variant="outline" 
                    size="sm"
                    className="w-full"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Add Authority
                  </Button>
                </div>
              </div>
            )}
          </TabsContent>
        </Tabs>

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
          <Label>
            {mode === 'private' && privacyMode !== PrivacyMode.AmountsOnly 
              ? 'Receiver Commitments' 
              : 'Receivers'
            }
          </Label>
          
          {mode === 'private' && privacyMode !== PrivacyMode.AmountsOnly && (
            <Alert className="mb-3">
              <Shield className="h-4 w-4" />
              <AlertDescription>
                Receiver addresses will be hidden using cryptographic commitments
              </AlertDescription>
            </Alert>
          )}
          
          {receivers.map((receiver, index) => (
            <div key={index} className="flex gap-2">
              <Input
                placeholder="Receiver wallet address"
                value={receiver.address}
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
              <span className="text-sm self-center w-12">
                {((receiver.share / 10000) * 100).toFixed(0)}%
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
            <Plus className="h-4 w-4 mr-2" />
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
          disabled={!isValid || initializePublic.isPending || initializeZk.isPending}
          className="w-full"
        >
          {mode === 'private' && <Shield className="h-4 w-4 mr-2" />}
          Create {mode === 'private' ? 'Private' : 'Public'} Payment Splitter
          {(initializePublic.isPending || initializeZk.isPending) && '...'}
        </Button>
      </CardContent>
    </Card>
  )
}

