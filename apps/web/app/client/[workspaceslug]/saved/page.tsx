"use client"
import { trpc } from "@/lib/trpc"
import { useMembership, useWorkspace } from "@/lib/queries"
import { usePageTitle } from "@/lib/pageTitle"
import { Button } from "@workspace/ui/components/button"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@workspace/ui/components/item"
import { Separator } from "@workspace/ui/components/separator"
import { BookmarkIcon, BookmarkOffIcon } from "lucide-react"
import { use } from "react"
import { useRouter } from "next/navigation"

export default function ({
  params,
}: {
  params: Promise<{ workspaceslug: string }>
}) {
  const { workspaceslug } = use(params)
  const workspace = useWorkspace(workspaceslug)
  usePageTitle("Saved", workspace.data?.name)
  const membership = useMembership(workspace.data?.id)
  const router = useRouter()
  const unsaveMessage = trpc.channel.deleteSavedMessage.useMutation({
    onSuccess: () => membership.refetch(),
  })

  return (
    <div className="flex h-full w-full flex-col">
      <div className="flex h-12.5 w-full flex-row items-center border-b px-2">
        <Button variant="ghost">
          <BookmarkIcon />
          Saved
        </Button>
        <div className="flex-1" />
      </div>
      <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
        <div className="mx-auto w-full max-w-[70%]">
          <div className="pt-2 pb-2 text-lg">Messages</div>
          <ItemGroup className="gap-0 overflow-hidden rounded-xl! border">
            {(membership.data?.messageSaves ?? [])
              .slice()
              .sort(
                (a, b) =>
                  new Date(b.message.createdAt).getTime() -
                  new Date(a.message.createdAt).getTime()
              )
              .map((save, index) => {
                const content = save.message.content as {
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
                  <div key={save.id}>
                    {index > 0 && <Separator />}
                    <Item
                      className="flex cursor-pointer rounded-none py-2 hover:bg-foreground/5"
                      onClick={() =>
                        router.push(
                          `/client/${workspaceslug}/channel/${save.message.channelId}`
                        )
                      }
                    >
                      <ItemMedia variant="icon" className="pt-1.5">
                        <BookmarkIcon />
                      </ItemMedia>
                      <ItemContent className="min-w-0">
                        <ItemTitle className="flex flex-wrap gap-x-2">
                          <span>{save.message.sentBy.name}</span>
                          <span className="font-normal text-muted-foreground">
                            in #{save.message.channel.name}
                          </span>
                        </ItemTitle>
                        <ItemDescription className="line-clamp-2 whitespace-pre-wrap">
                          {preview || "Open saved message"}
                        </ItemDescription>
                      </ItemContent>
                      <ItemActions onClick={(event) => event.stopPropagation()}>
                        <Button
                          size="icon"
                          variant="ghost"
                          title="Remove saved message"
                          disabled={unsaveMessage.isPending}
                          onClick={() =>
                            unsaveMessage.mutate({ saveId: save.id })
                          }
                        >
                          <BookmarkOffIcon />
                        </Button>
                      </ItemActions>
                    </Item>
                  </div>
                )
              })}
          </ItemGroup>
          {membership.data?.messageSaves.length === 0 && (
            <p className="py-3 text-sm text-muted-foreground">
              Messages you save will appear here.
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
