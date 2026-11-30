import { Presence, presenceLabel } from "@/lib/presence"
import { cn } from "@workspace/ui/lib/utils"

const presenceColor: Record<Presence, string> = {
  online: "bg-green-500",
  away: "bg-yellow-500",
  busy: "bg-red-500",
  offline: "bg-gray-400",
}

export function PresenceDot({
  presence,
  className,
}: {
  presence: Presence
  className?: string
}) {
  return (
    <span
      role="img"
      aria-label={presenceLabel[presence]}
      title={presenceLabel[presence]}
      className={cn(
        "inline-block size-2.5 shrink-0 rounded-full",
        presenceColor[presence],
        className
      )}
    />
  )
}
