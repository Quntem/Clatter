"use client"

import { MessageBlocks } from "@/components/client/MessageBlocks"
import { useChannel, useMembership, useWorkspace } from "@/lib/queries"
import { trpc } from "@/lib/trpc"
import { use, useEffect, useState } from "react"

export default function AppHomePage({
  params,
}: {
  params: Promise<{ workspaceslug: string; channelid: string }>
}) {
  const { workspaceslug, channelid } = use(params)
  const workspace = useWorkspace(workspaceslug)
  const membership = useMembership(workspace.data?.id)
  const channel = useChannel(channelid)
  const home = trpc.channel.appHomeLoad.useQuery({ channelId: channelid })
  const [blocks, setBlocks] = useState<
    Parameters<typeof MessageBlocks>[0]["blocks"]
  >([])

  useEffect(() => {
    if (home.data) {
      setBlocks(
        home.data.blocks as Parameters<typeof MessageBlocks>[0]["blocks"]
      )
    }
  }, [home.data])

  const memberNames = new Map(
    (workspace.data?.memberships ?? []).map((member) => [member.id, member.name])
  )
  for (const member of channel.data?.members ?? []) {
    memberNames.set(member.membership.id, member.membership.name)
  }

  if (home.isLoading) {
    return (
      <div
        className="flex h-full items-center justify-center"
        aria-label="Loading app home"
      >
        <div className="size-5 animate-spin rounded-full border-2 border-current border-r-transparent" />
      </div>
    )
  }

  if (home.isError) {
    return (
      <div className="p-4 text-sm text-destructive">
        Unable to load app home.
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col gap-2 p-6">
      <MessageBlocks
        blocks={blocks}
        messageId="apphome"
        channelId={channelid}
        viewerId={membership.data?.id}
        memberNames={memberNames}
        appHome
        onAppHomeBlocks={setBlocks}
      />
    </div>
  )
}
