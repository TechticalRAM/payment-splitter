import { Badge } from '@/components/ui/badge'
import { Lock, Eye, EyeOff, Users, Timer, Key } from 'lucide-react'
import { PrivacyMode, DecryptionMode } from '@/lib/crypto'
import { cn } from '@/lib/utils'

interface PrivacyBadgeProps {
  privacyMode?: PrivacyMode
  decryptionMode?: DecryptionMode
  className?: string
  size?: 'sm' | 'md' | 'lg'
}

export function PrivacyBadge({ 
  privacyMode, 
  decryptionMode,
  className,
  size = 'md'
}: PrivacyBadgeProps) {
  if (!privacyMode) return null

  const iconSize = size === 'sm' ? 'h-3 w-3' : size === 'lg' ? 'h-5 w-5' : 'h-4 w-4'

  return (
    <div className={cn('flex flex-wrap gap-2', className)}>
      {/* Privacy Mode Badge */}
      {privacyMode === PrivacyMode.AmountsOnly && (
        <Badge variant="secondary" className="flex items-center gap-1">
          <Lock className={iconSize} />
          <span>Private Amounts</span>
        </Badge>
      )}
      
      {privacyMode === PrivacyMode.AmountsAndReceivers && (
        <Badge variant="secondary" className="flex items-center gap-1">
          <EyeOff className={iconSize} />
          <span>Private Receivers</span>
        </Badge>
      )}
      
      {privacyMode === PrivacyMode.FullPrivacy && (
        <Badge variant="secondary" className="flex items-center gap-1 bg-primary/10 text-primary border-primary/20">
          <Users className={iconSize} />
          <span>Full Privacy</span>
        </Badge>
      )}

      {/* Decryption Mode Badge */}
      {decryptionMode === DecryptionMode.Timelock && (
        <Badge variant="outline" className="flex items-center gap-1">
          <Timer className={iconSize} />
          <span>Time-locked</span>
        </Badge>
      )}
      
      {decryptionMode === DecryptionMode.Threshold && (
        <Badge variant="outline" className="flex items-center gap-1">
          <Key className={iconSize} />
          <span>Threshold</span>
        </Badge>
      )}
    </div>
  )
}

// Status badge for showing proof generation status
interface ProofStatusBadgeProps {
  status: 'idle' | 'generating' | 'verifying' | 'valid' | 'invalid'
  className?: string
}

export function ProofStatusBadge({ status, className }: ProofStatusBadgeProps) {
  const getStatusConfig = () => {
    switch (status) {
      case 'generating':
        return {
          variant: 'secondary' as const,
          text: 'Generating proof...',
          className: 'animate-pulse'
        }
      case 'verifying':
        return {
          variant: 'secondary' as const,
          text: 'Verifying...',
          className: 'animate-pulse'
        }
      case 'valid':
        return {
          variant: 'default' as const,
          text: 'Proof valid ✓',
          className: 'bg-green-500/10 text-green-600 border-green-500/20'
        }
      case 'invalid':
        return {
          variant: 'destructive' as const,
          text: 'Invalid proof',
          className: ''
        }
      default:
        return null
    }
  }

  const config = getStatusConfig()
  if (!config) return null

  return (
    <Badge 
      variant={config.variant} 
      className={cn(config.className, className)}
    >
      {config.text}
    </Badge>
  )
}