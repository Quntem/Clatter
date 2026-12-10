"use client"

import { capture } from "@/components/client/posthog"
import { AuthProvider } from "@/lib/auth"
import { trpc } from "@/lib/trpc"
import { Button } from "@workspace/ui/components/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyMedia,
  EmptyTitle,
} from "@workspace/ui/components/empty"
import { Link, ShieldX } from "lucide-react"
import { useRouter } from "next/navigation"
import posthog from "posthog-js"
import { use } from "react"

export default function JoinPage({
  params,
}: {
  params: Promise<{ code: string }>
}) {
  const { code } = use(params)
  return (
    <AuthProvider>
      <JoinInner code={code} />
    </AuthProvider>
  )
}

function JoinInner({ code }: { code: string }) {
  const router = useRouter()
  const info = trpc.workspace.getInviteLinkInfo.useQuery({ code })
  const join = trpc.workspace.joinViaLink.useMutation({
    onSuccess: (res) => router.replace(`/client/${res.slug}`),
  })
  const error = info.error ?? join.error
  return (
    <div className="flex h-dvh w-full items-center justify-center bg-background">
      <title>Join workspace - Clatter</title>
      <Empty>
        <EmptyMedia variant={"icon"}>
          {info.isError ? <ShieldX /> : <Link />}
        </EmptyMedia>
        <EmptyContent>
          <EmptyTitle>
            {info.isError
              ? "Link unavailable"
              : info.data
                ? info.data.alreadyMember
                  ? `You're already in ${info.data.name}`
                  : `Join ${info.data.name}`
                : "Loading..."}
          </EmptyTitle>
          {error && <EmptyDescription>{error.message}</EmptyDescription>}
          {info.data && (
            <Button
              disabled={join.isPending}
              onClick={() =>
                join.mutateAsync({ code }).then(() => {
                  capture("invite_accept", {
                    workspaceId: info.data.workspaceId,
                    method: "DIRECT",
                  })
                })
              }
            >
              {info.data.alreadyMember ? "Open workspace" : "Join workspace"}
            </Button>
          )}
        </EmptyContent>
      </Empty>
    </div>
  )
}
