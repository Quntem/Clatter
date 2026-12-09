import { HomeFooter } from "@/components/home/HomeFooter"
import { HomeHeader } from "@/components/home/HomeHeader"
import React from "react"

export default function DocsLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="text-text-primary flex min-h-dvh flex-col overflow-x-hidden">
      <div className="pt-12">
        <HomeHeader active="docs" />
      </div>
      <div className="flex-1">{children}</div>
      <HomeFooter />
    </div>
  )
}
