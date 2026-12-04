import { channelsRouter } from "./api/channels"
import { workspaceRouter } from "./api/workspace"
import { developerRouter } from "./api/developer"
import { router } from "./trpc"
import type { inferRouterOutputs } from "@trpc/server"

export const appRouter = router({
  workspace: workspaceRouter,
  channel: channelsRouter,
  developer: developerRouter,
})

export type AppRouter = typeof appRouter
export type RouterOutputs = inferRouterOutputs<AppRouter>
