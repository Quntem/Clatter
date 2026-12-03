"use client"

import Script from "next/script"
import { useEffect } from "react"

const clientId = process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID
const slotId = process.env.NEXT_PUBLIC_ADSENSE_SLOT_ID

declare global {
  interface Window {
    adsbygoogle?: { [key: string]: unknown }[]
  }
}

export function AdBanner() {
  useEffect(() => {
    if (!clientId || !slotId) return

    try {
      ;(window.adsbygoogle = window.adsbygoogle || []).push({})
    } catch {
      // AdSense can throw when the same slot is initialized more than once.
    }
  }, [])

  if (!clientId || !slotId) {
    return (
      <div className="flex flex-col gap-1.5">
        <div
          role="complementary"
          aria-label="Advertisement"
          className="flex h-24 w-full items-center justify-center rounded-md bg-muted text-muted-foreground"
        >
          Ad here
        </div>
        <p className="text-center text-xs text-muted-foreground">
          Ads help keep Clatter free for everyone
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-1.5">
      <Script
        id="google-adsense"
        async
        crossOrigin="anonymous"
        src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${clientId}`}
        strategy="afterInteractive"
      />
      <ins
        className="adsbygoogle block w-full"
        data-ad-client={clientId}
        data-ad-slot={slotId}
        data-ad-format="horizontal"
        data-full-width-responsive="true"
        aria-label="Advertisement"
      />
      <p className="text-center text-xs text-muted-foreground">
        Ads help keep Clatter free for everyone
      </p>
    </div>
  )
}
