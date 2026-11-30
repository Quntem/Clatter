import { cn } from "@workspace/ui/lib/utils"
import { Crown, Shield, type LucideIcon } from "lucide-react"

type Role = "MEMBER" | "MANAGER" | "OWNER"

const roles: Partial<Record<Role, { icon: LucideIcon; label: string }>> = {
  OWNER: {
    icon: Crown,
    label: "Owner",
  },
  MANAGER: {
    icon: Shield,
    label: "Manager",
  },
}

export function RoleIcon({
  role,
  className,
}: {
  role: Role
  className?: string
}) {
  const entry = roles[role]
  if (!entry) return null
  const { icon: Icon, label } = entry
  return (
    <span title={label} className="inline-flex">
      <Icon
        role="img"
        aria-label={label}
        className={cn("size-3.5 shrink-0", className)}
      />
    </span>
  )
}
