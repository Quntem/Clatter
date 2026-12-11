"use client"

import dynamic from "next/dynamic"

export const DocumentEditor = dynamic(
  () => import("./documenteditor").then((m) => m.DocumentEditor),
  {
    ssr: false,
    loading: () => (
      <p className="p-4 text-sm text-muted-foreground">Loading document...</p>
    ),
  }
)
