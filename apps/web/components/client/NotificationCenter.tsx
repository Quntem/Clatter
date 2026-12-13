"use client"

import { Button } from "@workspace/ui/components/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@workspace/ui/components/popover"
import { Bell, Hash, LayoutGrid, Lock, User } from "lucide-react"
import { useState } from "react"

export type MentionPreview = { sender: string; preview: string }

type NotifChannel = {
  id: string
  name: string
  visibility: string
  members: {
    userId: string
    membership: {
      name: string
    }
  }[]
}

export function NotificationCenter({
  channels,
  selfId,
  unread,
  previews,
  onOpen,
}: {
  channels: NotifChannel[]
  selfId: string | undefined
  unread: Record<string, number> | undefined
  previews: Record<string, MentionPreview>
  onOpen: (channelId: string) => void
}) {
  const [open, setOpen] = useState(false)
  const items = channels
    .filter((channel) => (unread?.[channel.id] ?? 0) > 0)
    .map((channel) => {
      const personal =
        channel.visibility === "DIRECT" || channel.visibility === "APP"
      return {
        id: channel.id,
        count: unread?.[channel.id] ?? 0,
        visibility: channel.visibility,
        title: personal
          ? (channel.members.find((member) => member.userId !== selfId)
              ?.membership.name ?? "Direct message")
          : "#" + channel.name,
      }
    })
    .sort((a, b) => b.count - a.count)
  const total = items.reduce((sum, item) => sum + item.count, 0)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            size={"icon"}
            variant={"ghost"}
            className="relative"
            aria-label={
              total > 0 ? `Notifications (${total} unread)` : "Notifications"
            }
          >
            <Bell />
            {total > 0 && (
              <span className="absolute top-0.5 right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold text-white">
                {total > 99 ? "99+" : total}
              </span>
            )}
          </Button>
        }
      />
      <PopoverContent align="end" className="w-80 gap-0 p-0">
        <div className="flex items-center border-b px-3 py-2 font-medium">
          Notifications
        </div>
        {items.length === 0 ? (
          <div className="px-3 py-8 text-center text-sm text-muted-foreground">
            You're all caught up
          </div>
        ) : (
          <div className="flex max-h-96 flex-col overflow-y-auto">
            {items.map((item) => {
              const preview = previews[item.id]
              return (
                <button
                  key={item.id}
                  type="button"
                  className="flex w-full cursor-pointer flex-row items-start gap-2 px-3 py-2 text-left hover:bg-foreground/5"
                  onClick={() => {
                    setOpen(false)
                    onOpen(item.id)
                  }}
                >
                  <span className="mt-0.5 shrink-0 text-muted-foreground">
                    {item.visibility === "DIRECT" ? (
                      <User size={16} />
                    ) : item.visibility === "APP" ? (
                      <LayoutGrid size={16} />
                    ) : item.visibility === "PRIVATE" ? (
                      <Lock size={16} />
                    ) : (
                      <Hash size={16} />
                    )}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-medium">
                      {item.title}
                    </span>
                    {preview && (
                      <span className="truncate text-xs text-muted-foreground">
                        {preview.sender}: {preview.preview}
                      </span>
                    )}
                  </span>
                  <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-red-500 px-1.5 text-[11px] font-semibold text-white">
                    {item.count > 99 ? "99+" : item.count}
                  </span>
                </button>
              )
            })}
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}
