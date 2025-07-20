import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Label } from '@/components/ui/label'
import { Card, CardContent } from '@/components/ui/card'
import { Info, Lock, Eye, EyeOff, Users } from 'lucide-react'
import { PrivacyMode, DecryptionMode } from '@/lib/crypto'
import { useState } from 'react'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'

interface PrivacyModeSelectorProps {
  privacyMode: PrivacyMode
  onPrivacyModeChange: (mode: PrivacyMode) => void
  decryptionMode: DecryptionMode
  onDecryptionModeChange: (mode: DecryptionMode) => void
}

export function PrivacyModeSelector({
  privacyMode,
  onPrivacyModeChange,
  decryptionMode,
  onDecryptionModeChange,
}: PrivacyModeSelectorProps) {
  return (
    <div className="space-y-6">
      {/* Privacy Mode Selection */}
      <div>
        <Label className="text-base font-semibold mb-3 block">Privacy Mode</Label>
        <RadioGroup
          value={privacyMode}
          onValueChange={(value) => onPrivacyModeChange(value as PrivacyMode)}
        >
          <Card className="mb-3">
            <CardContent className="p-4">
              <div className="flex items-start space-x-3">
                <RadioGroupItem value={PrivacyMode.AmountsOnly} id="amounts-only" />
                <div className="flex-1">
                  <Label htmlFor="amounts-only" className="cursor-pointer">
                    <div className="flex items-center gap-2">
                      <Lock className="h-4 w-4" />
                      <span className="font-medium">Private Amounts</span>
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger>
                            <Info className="h-3 w-3 text-muted-foreground" />
                          </TooltipTrigger>
                          <TooltipContent>
                            <p className="max-w-xs">
                              Payment amounts are encrypted and hidden from public view.
                              Only the total can be revealed after decryption.
                            </p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">
                      Hide individual payment amounts while keeping receivers public
                    </p>
                  </Label>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="mb-3">
            <CardContent className="p-4">
              <div className="flex items-start space-x-3">
                <RadioGroupItem value={PrivacyMode.AmountsAndReceivers} id="amounts-receivers" />
                <div className="flex-1">
                  <Label htmlFor="amounts-receivers" className="cursor-pointer">
                    <div className="flex items-center gap-2">
                      <EyeOff className="h-4 w-4" />
                      <span className="font-medium">Private Amounts & Receivers</span>
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger>
                            <Info className="h-3 w-3 text-muted-foreground" />
                          </TooltipTrigger>
                          <TooltipContent>
                            <p className="max-w-xs">
                              Both payment amounts and receiver identities are hidden.
                              Receivers can claim funds using stealth addresses.
                            </p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">
                      Hide both payment amounts and receiver identities
                    </p>
                  </Label>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-start space-x-3">
                <RadioGroupItem value={PrivacyMode.FullPrivacy} id="full-privacy" />
                <div className="flex-1">
                  <Label htmlFor="full-privacy" className="cursor-pointer">
                    <div className="flex items-center gap-2">
                      <Users className="h-4 w-4" />
                      <span className="font-medium">Full Privacy</span>
                      <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded">Advanced</span>
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger>
                            <Info className="h-3 w-3 text-muted-foreground" />
                          </TooltipTrigger>
                          <TooltipContent>
                            <p className="max-w-xs">
                              Complete anonymity for all parties. Contributors remain
                              anonymous and all payment details are fully encrypted.
                            </p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">
                      Complete anonymity for contributors and receivers
                    </p>
                  </Label>
                </div>
              </div>
            </CardContent>
          </Card>
        </RadioGroup>
      </div>

      {/* Decryption Mode Selection */}
      <div>
        <Label className="text-base font-semibold mb-3 block">Decryption Method</Label>
        <RadioGroup
          value={decryptionMode}
          onValueChange={(value) => onDecryptionModeChange(value as DecryptionMode)}
        >
          <div className="space-y-3">
            <div className="flex items-center space-x-3">
              <RadioGroupItem value={DecryptionMode.Authority} id="authority" />
              <Label htmlFor="authority" className="cursor-pointer flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-medium">Authority</span>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger>
                        <Info className="h-3 w-3 text-muted-foreground" />
                      </TooltipTrigger>
                      <TooltipContent>
                        <p className="max-w-xs">
                          Only the payment splitter creator can decrypt and distribute funds
                        </p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </div>
              </Label>
            </div>

            <div className="flex items-center space-x-3">
              <RadioGroupItem value={DecryptionMode.Threshold} id="threshold" />
              <Label htmlFor="threshold" className="cursor-pointer flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-medium">Threshold</span>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger>
                        <Info className="h-3 w-3 text-muted-foreground" />
                      </TooltipTrigger>
                      <TooltipContent>
                        <p className="max-w-xs">
                          Requires multiple parties to cooperate for decryption (k-of-n)
                        </p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </div>
              </Label>
            </div>

            <div className="flex items-center space-x-3">
              <RadioGroupItem value={DecryptionMode.Timelock} id="timelock" />
              <Label htmlFor="timelock" className="cursor-pointer flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-medium">Timelock</span>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger>
                        <Info className="h-3 w-3 text-muted-foreground" />
                      </TooltipTrigger>
                      <TooltipContent>
                        <p className="max-w-xs">
                          Funds are automatically decryptable after a specified time period
                        </p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </div>
              </Label>
            </div>
          </div>
        </RadioGroup>
      </div>
    </div>
  )
}

