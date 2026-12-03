"use client"

import { BuildingComplex } from "lucide-react"

export function WorkspaceIcon({ image }: { image: string | null | undefined }) {
  if (image) {
    return (
      <img
        className="size-full bg-black object-cover"
        draggable={false}
        src={image}
      />
    )
  }
  return (
    <div className="flex size-full items-center justify-center bg-primary text-primary-foreground">
      <BuildingComplex className="size-1/2" />
    </div>
  )
}
