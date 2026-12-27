"use client"
import { trpc } from "@/lib/trpc"
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@workspace/ui/components/item"
import { Separator } from "@workspace/ui/components/separator"
import { PinIcon } from "lucide-react"
import { use } from "react"

export default function ({
  params,
}: {
  params: Promise<{ workspaceslug: string; channelid: string }>
}) {
  const { channelid } = use(params)
  const pinnedMessages = trpc.channel.getPinnedMessages.useQuery({
    channelId: channelid,
  })

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto p-4">
      <div className="mx-auto w-full max-w-[70%]">
        <div className="pt-2 pb-2 text-lg">Pinned messages</div>
        <ItemGroup className="gap-0 overflow-hidden rounded-xl! border">
          {(pinnedMessages.data ?? []).map((message, index) => {
            const content = message.content as {
              blocks?: Array<{ type?: string; content?: unknown }>
            }
            const preview = (content.blocks ?? [])
              .filter((block) => block.type === "text")
              .map((block) =>
                typeof block.content === "string" ? block.content : ""
              )
              .filter(Boolean)
              .join(" · ")

            return (
              <div key={message.id}>
                {index > 0 && <Separator />}
                <Item className="flex rounded-none py-2">
                  <ItemMedia variant="icon" className="pt-1.5">
                    <PinIcon />
                  </ItemMedia>
                  <ItemContent className="min-w-0">
                    <ItemTitle>{message.sentBy.name}</ItemTitle>
                    <ItemDescription className="line-clamp-2 whitespace-pre-wrap">
                      {preview || "Pinned message"}
                    </ItemDescription>
                  </ItemContent>
                </Item>
              </div>
            )
          })}
        </ItemGroup>
        {pinnedMessages.data?.length === 0 && (
          <p className="py-3 text-sm text-muted-foreground">
            No pinned messages in this channel.
          </p>
        )}
      </div>
    </div>
  )
}
