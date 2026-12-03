import React from "react"
import "../home.css"
import { HomeHeader } from "@/components/home/HomeHeader"
import { HomeFooter } from "@/components/home/HomeFooter"

export default function ChangelogLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="text-text-primary flex min-h-dvh flex-col overflow-x-hidden">
      <div className="pt-12">
        <HomeHeader active="changelog" />
      </div>
      <div className="flex-1">{children}</div>
      <HomeFooter />
    </div>
  )
}
