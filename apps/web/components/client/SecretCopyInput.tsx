"use client"

import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { Check, Copy, Eye, EyeOff } from "lucide-react"
import { useState } from "react"

interface CopyInputProps {
  value?: string | null
}

export function SecretCopyInput({ value }: CopyInputProps) {
  const [revealed, setRevealed] = useState(false)
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    if (!value) return
    await navigator.clipboard.writeText(value)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="flex flex-row gap-2">
      <Input
        type={revealed ? "text" : "password"}
        readOnly
        disabled
        value={value ?? ""}
      />
      <Button
        type="button"
        variant={"outline"}
        size={"icon"}
        disabled={!value}
        onClick={() => setRevealed((prev) => !prev)}
        aria-label={revealed ? "Hide secret" : "Reveal secret"}
      >
        {revealed ? (
          <EyeOff className="h-4 w-4" />
        ) : (
          <Eye className="h-4 w-4" />
        )}
      </Button>
      <Button
        type="button"
        variant={"outline"}
        size={"icon"}
        disabled={!value}
        onClick={handleCopy}
        aria-label="Copy secret"
      >
        {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
      </Button>
    </div>
  )
}
