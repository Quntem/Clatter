import { channelsRouter } from "./api/channels"
import { workspaceRouter } from "./api/workspace"
import { developerRouter } from "./api/developer"
import { documentRouter } from "./api/document"
import { router } from "./trpc"
import type { inferRouterOutputs } from "@trpc/server"

export const appRouter = router({
  workspace: workspaceRouter,
  channel: channelsRouter,
  developer: developerRouter,
  document: documentRouter,
})

export type AppRouter = typeof appRouter
export type RouterOutputs = inferRouterOutputs<AppRouter>
