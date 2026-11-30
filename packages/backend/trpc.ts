import { initTRPC, TRPCError } from "@trpc/server"
import type { CreateHTTPContextOptions } from "@trpc/server/adapters/standalone"
import { VerifySession } from "keystone-lib"
import { prisma } from "./prisma"

export const DEV_AUTH =
  process.env.NODE_ENV !== "production" && process.env.DEV_AUTH === "true"
if (DEV_AUTH)
  console.warn("[auth] DEV_AUTH enabled: dev: session tokens are accepted")

function parseDevSession(token: string) {
  if (!DEV_AUTH || !token.startsWith("dev:")) return null
  const [, id, ...rest] = token.split(":")
  if (!id?.startsWith("dev_") || !rest.length) return null
  try {
    const name = decodeURIComponent(rest.join(":"))
    return {
      id,
      name,
      username: id,
      email: `${id}@dev.local`,
    }
  } catch {
    return null
  }
}

type AuthMeta = {
  requiresAuth: boolean
}

// Initial HTTP context
export const sessionIdContext = (opts: CreateHTTPContextOptions) => {
  const authorization = opts.req.headers.authorization

  const sessionId = authorization?.replace(/^Bearer\s+/i, "").trim() || null

  return {
    req: opts.req,
    res: opts.res,
    sessionId,
  }
}

export type SessionIdContext = ReturnType<typeof sessionIdContext>

// Initialize tRPC
export const t = initTRPC.context<SessionIdContext>().meta<AuthMeta>().create()

export const router = t.router

// Public procedures don't require authentication
export const publicProcedure = t.procedure

// Authenticated procedures require a valid Keystone session
export const authProcedure = t.procedure.use(async (opts) => {
  const sessionId = opts.ctx.sessionId

  if (!sessionId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "No session ID provided",
    })
  }

  const devUser = parseDevSession(sessionId)
  if (devUser) {
    const user = await prisma.user.upsert({
      where: { keystoneId: devUser.id },
      update: {},
      create: {
        keystoneId: devUser.id,
        username: devUser.username,
        email: devUser.email,
        keystoneObject: devUser,
      },
    })
    return opts.next({ ctx: { ...opts.ctx, session: { user: devUser }, user } })
  }

  let session
  let user

  try {
    session = await VerifySession({
      sessionId,
      appId: process.env.APP_ID!,
      keystoneUrl: process.env.KEYSTONE_URL!,
      appSecret: process.env.APP_SECRET!,
    })
    user = await prisma.user.upsert({
      update: {
        keystoneId: session.user.id,
        username:
          session.user.username +
          (session.tenant?.name ? `_${session.tenant.name}` : ""),
        keystoneObject: JSON.parse(JSON.stringify(session.user)),
        email: session.user.email ?? "",
      },
      create: {
        keystoneId: session.user.id,
        username:
          session.user.username +
          (session.tenant?.name ? `_${session.tenant.name}` : ""),
        keystoneObject: JSON.parse(JSON.stringify(session.user)),
        email: session.user.email ?? "",
      },
      where: {
        keystoneId: session.user.id,
      },
    })
  } catch (error) {
    console.warn("session verify/upsert failed:", error)
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "Failed to verify session",
    })
  }

  if (!session) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "Invalid or expired session",
    })
  }

  return opts.next({
    ctx: {
      ...opts.ctx,
      session,
      user,
    },
  })
})
