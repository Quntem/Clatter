"use client"

import { skipToken } from "@tanstack/react-query"
import type { TRPCClientErrorLike } from "@trpc/client"
import type { UseTRPCQueryResult } from "@trpc/react-query/shared"
import type { AppRouter, RouterOutputs } from "@workspace/backend/router"
import { trpc } from "./trpc"
import { useRouter } from "next/navigation"
import { useCallback, useEffect } from "react"
import { getLastChannel } from "./lastChannel"
import { beginNav, navLoaded } from "./debug"

type QueryResult<TData> = UseTRPCQueryResult<
  TData,
  TRPCClientErrorLike<AppRouter>
>

export function useWorkspace(
  slug: string
): QueryResult<RouterOutputs["workspace"]["get"]> {
  return trpc.workspace.get.useQuery(
    { slug },
    { staleTime: 5000, refetchInterval: 5000 }
  )
}

export function useMembership(
  workspaceId: string | undefined
): QueryResult<RouterOutputs["workspace"]["getMembership"]> {
  return trpc.workspace.getMembership.useQuery(
    workspaceId ? { workspaceId } : skipToken,
    { staleTime: 5000, refetchInterval: 5000 }
  )
}

export function useChannel(
  channelId: string
): QueryResult<RouterOutputs["channel"]["get"]> {
  return trpc.channel.get.useQuery({ id: channelId }, { staleTime: 5000 })
}

export function useWorkspaceHeartbeat(workspaceId: string | undefined) {
  const { mutate } = trpc.workspace.heartbeat.useMutation()
  useEffect(() => {
    if (!workspaceId) return
    const beat = () => {
      if (!document.hidden) mutate({ workspaceId })
    }
    beat()
    const interval = setInterval(beat, 30000)
    document.addEventListener("visibilitychange", beat)
    return () => {
      clearInterval(interval)
      document.removeEventListener("visibilitychange", beat)
    }
  }, [workspaceId, mutate])
}

let navToken = 0

export function useReadyNavigation() {
  const router = useRouter()
  const utils = trpc.useUtils()

  const go = useCallback(
    async (
      href: string | (() => string),
      load: () => Promise<unknown>,
      label: () => string
    ) => {
      const token = ++navToken
      beginNav(label)
      try {
        await load()
      } catch {}
      if (token === navToken) {
        navLoaded()
        router.push(typeof href === "function" ? href() : href)
      }
    },
    [router]
  )

  return {
    toWorkspace: (slug: string) => {
      let channelId: string | undefined
      return go(
        () =>
          channelId
            ? `/client/${slug}/channel/${channelId}`
            : `/client/${slug}/directory`,
        async () => {
          const ws = await utils.workspace.get.fetch(
            { slug },
            { staleTime: 30000 }
          )
          await utils.workspace.getMembership.fetch(
            { workspaceId: ws.id },
            { staleTime: 30000 }
          )
          const last = getLastChannel(slug)
          if (last && ws.channels.some((item) => item.id === last)) {
            await utils.channel.get.fetch({ id: last }, { staleTime: 5000 })
            channelId = last
          }
        },
        () => `Workspace > ${slug}`
      )
    },
    toChannel: (slug: string, channelId: string) =>
      go(
        `/client/${slug}/channel/${channelId}`,
        () => utils.channel.get.fetch({ id: channelId }, { staleTime: 5000 }),
        () =>
          `Channel > ${utils.channel.get.getData({ id: channelId })?.name ?? channelId.slice(0, 8)}`
      ),
  }
}
