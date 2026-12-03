import { ChangeType, ParsedVersion, stageLabel } from "@/lib/changelog"
import { Bug, LucideIcon, Plus, RefreshCw, Trash2 } from "lucide-react"

export const TYPE_META: Record<
  ChangeType,
  { label: string; Icon: LucideIcon; badge: string; dot: string }
> = {
  added: {
    label: "Added",
    Icon: Plus,
    badge: "bg-green-500/15 text-green-700",
    dot: "bg-green-500",
  },
  changed: {
    label: "Changed",
    Icon: RefreshCw,
    badge: "bg-blue-500/15 text-blue-700",
    dot: "bg-blue-500",
  },
  fixed: {
    label: "Fixed",
    Icon: Bug,
    badge: "bg-amber-500/15 text-amber-700",
    dot: "bg-amber-500",
  },
  removed: {
    label: "Removed",
    Icon: Trash2,
    badge: "bg-red-500/15 text-red-700",
    dot: "bg-red-500",
  },
}

export function formatDate(date: string) {
  const parsed = new Date(date + "T00:00:00Z")
  return isNaN(parsed.getTime())
    ? date
    : parsed.toLocaleDateString("en-GB", {
        year: "numeric",
        month: "long",
        day: "numeric",
        timeZone: "UTC",
      })
}

export function StageBadge({ version }: { version: ParsedVersion }) {
  const label = stageLabel(version.stage)
  if (!label) return null
  return (
    <span className="bg-background-2 rounded-full px-2.5 py-0.5 text-xs font-semibold">
      {label} {version.stageNumber}
    </span>
  )
}

export function CountChip({
  type,
  count,
}: {
  type: ChangeType
  count: number
}) {
  const { label, Icon, badge } = TYPE_META[type]
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${badge}`}
    >
      <Icon size={12} />
      {count} {label}
    </span>
  )
}
