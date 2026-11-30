"use client"

import { changelog, ChangeType, formatVersion } from "@/lib/changelog"
import { usePageTitle } from "@/lib/pageTitle"
import { Button } from "@workspace/ui/components/button"
import { ScrollText } from "lucide-react"

const typeStyles: Record<ChangeType, { label: string; className: string }> = {
  added: {
    label: "Added",
    className: "bg-green-500/15 text-green-700 dark:text-green-400",
  },
  changed: {
    label: "Changed",
    className: "bg-blue-500/15 text-blue-700 dark:text-blue-400",
  },
  fixed: {
    label: "Fixed",
    className: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
  },
  removed: {
    label: "Removed",
    className: "bg-red-500/15 text-red-700 dark:text-red-400",
  },
}

function formatDate(date: string) {
  const parsed = new Date(date + "T00:00:00")
  return isNaN(parsed.getTime())
    ? date
    : parsed.toLocaleDateString(undefined, {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
}

export function ChangelogPage() {
  usePageTitle("Changelog")
  return (
    <div className="flex h-full w-full flex-col">
      <div className="flex h-12.5 w-full shrink-0 flex-row items-center border-b px-2">
        <Button variant={"ghost"}>
          <ScrollText />
          Changelog
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        <div className="mx-auto flex w-full max-w-[70%] flex-col gap-4">
          {changelog.map((entry) => (
            <div
              key={entry.version}
              className="flex flex-col gap-3 rounded-xl border p-4"
            >
              <div className="flex flex-row items-baseline gap-2">
                <div className="text-lg font-semibold">
                  {formatVersion(entry.parsed)}{" "}
                </div>
                {entry.parsed.stage && (
                  <span className="rounded-md bg-foreground/10 px-1.5 py-0.5 text-xs font-medium">
                    {entry.parsed.stage === "a"
                      ? "Alpha"
                      : entry.parsed.stage === "b"
                        ? "Beta"
                        : "Pre-release"}{" "}
                    {entry.parsed.stageNumber}
                  </span>
                )}
                {entry.title && (
                  <div className="text-muted-foreground">{entry.title}</div>
                )}
                <div className="flex-1" />
                <div className="text-sm text-muted-foreground">
                  {formatDate(entry.date)}
                </div>
              </div>
              <ul className="flex flex-col gap-2">
                {entry.changes.map((change, index) => (
                  <li
                    key={index}
                    className="flex flex-row items-start gap-2 text-sm"
                  >
                    <span
                      className={`shrink-0 rounded-md px-1.5 py-0.5 text-xs font-medium ${typeStyles[change.type].className}`}
                    >
                      {typeStyles[change.type].label}
                    </span>
                    <span>{change.text}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
