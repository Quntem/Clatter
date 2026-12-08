"use client"

import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { Check, Copy } from "lucide-react"
import { useEffect, useRef, useState } from "react"

interface CopyInputProps {
  value?: string | null
  resetMs?: number
}

export function CopyInput({ value, resetMs = 2500 }: CopyInputProps) {
  const [copied, setCopied] = useState(false)
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
      }
    }
  }, [])

  const handleCopy = async () => {
    if (!value) return
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
      }
      timeoutRef.current = setTimeout(() => setCopied(false), resetMs)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="flex flex-row gap-2">
      <Input readOnly disabled value={value ?? ""} />
      <Button
        type="button"
        variant={"outline"}
        size={"icon"}
        disabled={!value}
        onClick={handleCopy}
        aria-label="Copy value"
        title={copied ? "Copied" : "Copy"}
      >
        {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
      </Button>
    </div>
  )
}
