import { timingSafeEqual } from "node:crypto"
import type { IncomingMessage, ServerResponse } from "node:http"
import { prisma } from "./prisma"
import { ChannelVisibility } from "./generated/prisma/enums"
import z from "zod"
import { LIMITS, messageWithinLimits } from "./limits"
import {
  dispatchAppWebhooks,
  ee,
  replyPreview,
  type ChannelEvent,
} from "./api/channels"

class HttpError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message)
  }
}

function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "Content-Type": "application/json" })
  res.end(JSON.stringify(body))
}

function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a)
  const bb = Buffer.from(b)
  return ab.length === bb.length && timingSafeEqual(ab, bb)
}

async function authenticate(req: IncomingMessage) {
  const token = (req.headers.authorization ?? "")
    .replace(/^Bearer\s+/i, "")
    .trim()
  const [appId, secret] = token.split(":")
  const app = appId
    ? await prisma.app.findUnique({ where: { id: appId } })
    : null
  if (!app || !secret || !safeEqual(app.appSecret, secret)) {
    throw new HttpError(401, "Invalid app credentials")
  }

  const requestedMembershipId = req.headers["x-clatter-membership-id"]
  let membership
  if (requestedMembershipId !== undefined) {
    if (Array.isArray(requestedMembershipId) || !requestedMembershipId.trim()) {
      throw new HttpError(400, "Invalid x-clatter-membership-id header")
    }
    membership = await prisma.workspaceMembership.findFirst({
      where: {
        id: requestedMembershipId.trim(),
        appId: app.id,
        deactivated: false,
      },
    })
    if (!membership) {
      throw new HttpError(403, "App does not have an active membership with that ID")
    }
  } else {
    membership = await prisma.workspaceMembership.upsert({
      where: {
        appId_workspaceId: { appId: app.id, workspaceId: app.workspaceId },
      },
      update: {
        name: app.name,
        profilePicture: app.icon,
      },
      create: {
        appId: app.id,
        workspaceId: app.workspaceId,
        name: app.name,
        profilePicture: app.icon,
      },
    })
  }
  if (membership.deactivated) throw new HttpError(403, "App is deactivated")

  return { app, membership }
}
type Authed = Awaited<ReturnType<typeof authenticate>>

const RATE_LIMITS = {
  me: 300,
  getChannel: 300,
  getMessage: 300,
  listChannels: 120,
  listMembers: 120,
  listWorkspaces: 120,
  listMessages: 120,
  sendMessage: 60,
  editMessage: 60,
  deleteMessage: 60,
  other: 120,
  manageSubchannels: 30,
  manageMembers: 30,
} as const
type RateLimitKey = keyof typeof RATE_LIMITS

function endpointOf(method: string | undefined, parts: string[]): RateLimitKey {
  if (method === "GET" && parts.length === 1 && parts[0] === "me") {
    return "me"
  }
  if (method === "GET" && parts.length === 1 && parts[0] === "members") {
    return "listMembers"
  }
  if (method === "GET" && parts.length === 1 && parts[0] === "workspaces") {
    return "listWorkspaces"
  }
  if (method === "GET" && parts.length === 2 && parts[0] === "members") {
    return "listMembers"
  }
  if (parts[0] === "channels") {
    if (parts.length === 3 && parts[2] === "members") {
      if (method === "GET") return "listMembers"
      if (method === "POST") return "manageMembers"
    }
    if (parts.length === 4 && parts[2] === "members" && method === "DELETE")
      return "manageMembers"
    if (parts.length === 3 && parts[2] === "subchannels" && method === "POST")
      return "manageSubchannels"
    if (parts.length === 4 && parts[2] === "subchannels" && method === "PATCH")
      return "manageSubchannels"
    if (method === "GET" && parts.length === 1) return "listChannels"
    if (method === "GET" && parts.length === 2) return "getChannel"
    if (parts.length === 3 && parts[2] === "messages") {
      if (method === "GET") return "listMessages"
      if (method === "POST") return "sendMessage"
    }
    if (parts.length === 4 && parts[2] === "messages") {
      if (method === "GET") return "getMessage"
      if (method === "PATCH") return "editMessage"
      if (method === "DELETE") return "deleteMessage"
    }
  }
  return "other"
}

const hits = new Map<string, { count: number; resetAt: number }>()
function rateLimit(appId: string, endpoint: RateLimitKey) {
  const entry = hits.get(`${appId}:${endpoint}`)
  if (!entry || entry.resetAt < Date.now()) {
    hits.set(`${appId}:${endpoint}`, { count: 1, resetAt: Date.now() + 60000 })
    return
  }
  if (++entry.count > RATE_LIMITS[endpoint]) {
    throw new HttpError(429, "Rate limit exceeded")
  }
}

async function readJson(req: IncomingMessage) {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > 200000) {
      throw new HttpError(413, "Body too large")
    }
    chunks.push(chunk)
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString() || "{}")
  } catch {
    throw new HttpError(400, "Invalid JSON")
  }
}

const channelAccess = (a: Authed) => ({
  workspaceId: a.membership.workspaceId,
  OR: [
    {
      visibility: ChannelVisibility.PUBLIC,
    },
    {
      members: {
        some: {
          userId: a.membership.id,
        },
      },
    },
  ],
})

const channelSelect = {
  id: true,
  name: true,
  visibility: true,
  parentChannelId: true,
  archived: true,
} as const

function pageLimit(url: URL) {
  return Math.min(Math.max(Number(url.searchParams.get("limit")) || 50, 1), 100)
}

async function getChannel(a: Authed, channelId: string) {
  const channel = await prisma.channel.findFirst({
    where: {
      id: channelId,
      ...channelAccess(a),
    },
    select: {
      id: true,
    },
  })
  if (!channel) {
    throw new HttpError(404, "Channel not found")
  }
  return channel
}

function publicMessage(m: {
  id: string
  channelId: string
  content: unknown
  inReplyToId: string | null
  createdAt: Date
  updatedAt: Date
  sentBy: { id: string; name: string; appId: string | null }
}) {
  const blocks = (m.content as any)?.blocks
  const safeBlocks = Array.isArray(blocks) ? blocks : []
  const text = safeBlocks
    .filter((b) => b?.type === "text" && typeof b.content === "string")
    .map((b) => b.content)
    .join("\n")
  return {
    id: m.id,
    channelId: m.channelId,
    text,
    blocks: safeBlocks,
    inReplyToId: m.inReplyToId,
    createdAt: m.createdAt,
    updatedAt: m.updatedAt,
    sender: {
      id: m.sentBy.id,
      name: m.sentBy.name,
      isApp: m.sentBy.appId !== null,
    },
  }
}

const sendBody = z
  .object({
    text: z.string().trim().min(1).max(LIMITS.messageText).optional(),
    blocks: z.array(z.unknown()).max(LIMITS.messageBlocks).optional(),
    inReplyToId: z.string().optional(),
  })
  .refine((body) => body.text !== undefined || body.blocks !== undefined, {
    message: "Provide text or blocks",
  })

async function route(req: IncomingMessage, res: ServerResponse) {
  const url = new URL(req.url ?? "/", "http://localhost")
  const parts = url.pathname
    .replace(/^\/api\/v1/, "")
    .split("/")
    .filter(Boolean)

  const a = await authenticate(req)
  rateLimit(a.app.id, endpointOf(req.method, parts))

  // GET /api/v1/me
  if (req.method === "GET" && parts.length === 1 && parts[0] === "me") {
    return send(res, 200, {
      app: {
        id: a.app.id,
        name: a.app.name,
        description: a.app.description,
      },
      workspaceId: a.membership.workspaceId,
      memberId: a.membership.id,
    })
  }

  // GET /api/v1/workspaces
  if (req.method === "GET" && parts.length === 1 && parts[0] === "workspaces") {
    const memberships = await prisma.workspaceMembership.findMany({
      where: { appId: a.app.id, deactivated: false },
      select: {
        id: true,
        workspace: { select: { id: true, name: true, slug: true } },
      },
      orderBy: { workspace: { name: "asc" } },
    })
    return send(res, 200, {
      workspaces: memberships.map(({ id, workspace }) => ({
        id: workspace.id,
        name: workspace.name,
        slug: workspace.slug,
        membershipId: id,
      })),
    })
  }

  // GET /api/v1/members
  if (req.method === "GET" && parts.length === 1 && parts[0] === "members") {
    const after = url.searchParams.get("after")
    const rows = await prisma.workspaceMembership.findMany({
      where: {
        workspaceId: a.membership.workspaceId,
        deactivated: false,
      },
      select: {
        id: true,
        userId: true,
        name: true,
        appId: true,
        role: true,
      },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      take: pageLimit(url),
      ...(after ? { cursor: { id: after }, skip: 1 } : {}),
    })
    return send(res, 200, {
      members: rows.map((m) => ({
        id: m.id,
        userId: m.userId,
        name: m.name,
        isApp: m.appId !== null,
        role: m.role,
      })),
    })
  }

  // GET /api/v1/members/:membershipId
  if (req.method === "GET" && parts.length === 2 && parts[0] === "members") {
    const member = await prisma.workspaceMembership.findFirst({
      where: {
        workspaceId: a.membership.workspaceId,
        id: parts[1],
        deactivated: false,
      },
      select: {
        id: true,
        userId: true,
        name: true,
        appId: true,
        role: true,
      },
    })
    if (!member) throw new HttpError(404, "Workspace member not found")
    return send(res, 200, {
      member: {
        id: member.id,
        userId: member.userId,
        name: member.name,
        isApp: member.appId !== null,
        role: member.role,
      },
    })
  }

  // GET /api/v1/members/:membershipId/app-channel
  // Returns the existing APP conversation between this app and a workspace member.
  if (
    req.method === "GET" &&
    parts.length === 3 &&
    parts[0] === "members" &&
    parts[2] === "app-channel"
  ) {
    const member = await prisma.workspaceMembership.findFirst({
      where: {
        id: parts[1],
        workspaceId: a.membership.workspaceId,
        deactivated: false,
        appId: null,
      },
      select: { id: true },
    })
    if (!member) throw new HttpError(404, "Workspace member not found")

    const channel = await prisma.channel.findFirst({
      where: {
        workspaceId: a.membership.workspaceId,
        visibility: ChannelVisibility.APP,
        members: {
          every: { userId: { in: [a.membership.id, member.id] } },
          some: { userId: a.membership.id },
        },
        AND: [{ members: { some: { userId: member.id } } }],
      },
      select: { id: true },
    })
    if (!channel) throw new HttpError(404, "App conversation not found")
    return send(res, 200, { channelId: channel.id })
  }

  if (parts[0] === "channels") {
    if (req.method === "GET" && parts.length === 3 && parts[2] === "members") {
      const channel = await getChannel(a, parts[1]!)
      const members = await prisma.channelMembership.findMany({
        where: {
          channelId: channel.id,
          membership: { deactivated: false },
        },
        select: {
          userId: true,
          role: true,
          membership: {
            select: { userId: true, name: true, appId: true },
          },
        },
        orderBy: { membership: { name: "asc" } },
      })
      return send(res, 200, {
        members: members.map(({ userId, role, membership }) => ({
          id: userId,
          userId: membership.userId,
          name: membership.name,
          isApp: membership.appId !== null,
          role,
        })),
      })
    }

    if (
      req.method === "DELETE" &&
      parts.length === 4 &&
      parts[2] === "members"
    ) {
      const channel = await prisma.channel.findFirst({
        where: { id: parts[1]!, workspaceId: a.membership.workspaceId },
        include: { members: true },
      })
      if (!channel) throw new HttpError(404, "Channel not found")
      if (
        !channel.members.some(
          (m) => m.userId === a.membership.id && m.role === "ADMIN"
        )
      ) {
        throw new HttpError(403, "Your app must be a channel admin")
      }
      const member = channel.members.find((m) => m.userId === parts[3])
      if (!member) throw new HttpError(404, "Channel member not found")
      await prisma.channelMembership.delete({ where: { id: member.id } })
      return send(res, 200, { channelId: channel.id, memberId: member.userId })
    }

    if (req.method === "POST" && parts.length === 3 && parts[2] === "members") {
      const channel = await prisma.channel.findFirst({
        where: { id: parts[1]!, workspaceId: a.membership.workspaceId },
        include: { members: true },
      })
      if (!channel) throw new HttpError(404, "Channel not found")
      if (
        !channel.members.some(
          (m) => m.userId === a.membership.id && m.role === "ADMIN"
        )
      ) {
        throw new HttpError(403, "Your app must be a channel admin")
      }
      const body = z
        .object({ memberId: z.string() })
        .safeParse(await readJson(req))
      if (!body.success)
        throw new HttpError(400, body.error.issues[0]?.message ?? "Bad input")
      const member = await prisma.workspaceMembership.findFirst({
        where: {
          id: body.data.memberId,
          workspaceId: channel.workspaceId,
          deactivated: false,
        },
        select: { id: true },
      })
      if (!member) throw new HttpError(404, "Workspace member not found")
      let channelMember = await prisma.channelMembership.findFirst({
        where: { channelId: channel.id, userId: member.id },
      })
      if (!channelMember) {
        channelMember = await prisma.channelMembership.create({
          data: { channelId: channel.id, userId: member.id },
        })
      }
      return send(res, 200, {
        channelId: channel.id,
        memberId: channelMember.userId,
      })
    }
    if (
      parts.length === 3 &&
      parts[2] === "subchannels" &&
      req.method === "POST"
    ) {
      const parent = await prisma.channel.findFirst({
        where: { id: parts[1]!, workspaceId: a.membership.workspaceId },
        include: { members: true },
      })
      if (!parent) throw new HttpError(404, "Channel not found")
      if (
        !parent.members.some(
          (m) => m.userId === a.membership.id && m.role === "ADMIN"
        )
      ) {
        throw new HttpError(403, "Your app must be a channel admin")
      }
      const body = z
        .object({
          name: z
            .string()
            .trim()
            .toLowerCase()
            .regex(/^\S+$/, "Spaces are not allowed")
            .min(1)
            .max(LIMITS.channelName),
          visibility: z
            .enum([ChannelVisibility.PUBLIC, ChannelVisibility.PRIVATE])
            .default(ChannelVisibility.PUBLIC),
        })
        .safeParse(await readJson(req))
      if (!body.success)
        throw new HttpError(400, body.error.issues[0]?.message ?? "Bad input")
      const subchannel = await prisma.channel.create({
        data: {
          name: body.data.name,
          visibility: body.data.visibility,
          workspaceId: parent.workspaceId,
          parentChannelId: parent.id,
          members: { create: { userId: a.membership.id, role: "ADMIN" } },
        },
        select: {
          id: true,
          name: true,
          visibility: true,
          parentChannelId: true,
          archived: true,
        },
      })
      return send(res, 201, { channel: subchannel })
    }

    if (
      parts.length === 4 &&
      parts[2] === "subchannels" &&
      req.method === "PATCH"
    ) {
      const parent = await prisma.channel.findFirst({
        where: { id: parts[1]!, workspaceId: a.membership.workspaceId },
        include: { members: true },
      })
      if (!parent) throw new HttpError(404, "Channel not found")
      if (
        !parent.members.some(
          (m) => m.userId === a.membership.id && m.role === "ADMIN"
        )
      ) {
        throw new HttpError(403, "Your app must be a channel admin")
      }
      const child = await prisma.channel.findFirst({
        where: {
          id: parts[3]!,
          workspaceId: parent.workspaceId,
          parentChannelId: parent.id,
        },
        select: { id: true },
      })
      if (!child) throw new HttpError(404, "Subchannel not found")
      const body = z
        .object({ archived: z.boolean() })
        .safeParse(await readJson(req))
      if (!body.success)
        throw new HttpError(400, body.error.issues[0]?.message ?? "Bad input")
      const subchannel = await prisma.channel.update({
        where: { id: child.id },
        data: { archived: body.data.archived },
        select: {
          id: true,
          name: true,
          visibility: true,
          parentChannelId: true,
          archived: true,
        },
      })
      return send(res, 200, { channel: subchannel })
    }

    if (req.method === "GET" && parts.length === 1) {
      const channels = await prisma.channel.findMany({
        where: channelAccess(a),
        select: channelSelect,
        orderBy: { name: "asc" },
      })
      return send(res, 200, { channels })
    }

    // GET /api/v1/channels/{channelId}
    if (req.method === "GET" && parts.length === 2) {
      const channel = await prisma.channel.findFirst({
        where: {
          id: parts[1]!,
          ...channelAccess(a),
        },
        select: {
          ...channelSelect,
          subChannels: {
            where: {
              OR: [
                { visibility: ChannelVisibility.PUBLIC },
                { members: { some: { userId: a.membership.id } } },
              ],
            },
            select: {
              id: true,
              name: true,
              visibility: true,
              parentChannelId: true,
              archived: true,
            },
            orderBy: { name: "asc" },
          },
        },
      })
      if (!channel) {
        throw new HttpError(404, "Channel not found")
      }
      return send(res, 200, { channel })
    }

    if (parts.length === 4 && parts[2] === "messages") {
      const channel = await getChannel(a, parts[1]!)
      const message = await prisma.message.findFirst({
        where: {
          id: parts[3]!,
          channelId: channel.id,
        },
        include: {
          sentBy: true,
        },
      })
      if (!message) {
        throw new HttpError(404, "Message not found")
      }

      // GET /api/v1/channels/{channelId}/messages/{messageId}
      if (req.method === "GET") {
        return send(res, 200, { message: publicMessage(message) })
      }

      // PATCH /api/v1/channels/{channelId}/messages/{messageId}
      if (req.method === "PATCH") {
        if (message.sentById !== a.membership.id) {
          throw new HttpError(403, "You can only edit messages your app sent")
        }
        const parsed = sendBody.safeParse(await readJson(req))
        if (!parsed.success) {
          throw new HttpError(400, parsed.error.issues[0]?.message ?? "Bad input")
        }
        const content = {
          blocks: parsed.data.blocks ?? [{ type: "text", content: parsed.data.text! }],
        }
        if (!messageWithinLimits(content)) {
          throw new HttpError(400, "Message is too long")
        }
        const tokenIds = new Set(
          content.blocks.flatMap((block: any) =>
            block?.type === "text" && typeof block.content === "string"
              ? [...block.content.matchAll(/<@([0-9a-fA-F-]{36})>/g)].map((match) => match[1]!)
              : []
          )
        )
        const mentioned = tokenIds.size
          ? await prisma.channelMembership.findMany({
              where: {
                channelId: channel.id,
                userId: { in: [...tokenIds].slice(0, 100) },
                membership: { deactivated: false },
              },
              select: { userId: true },
            })
          : []
        const updated = await prisma.message.update({
          where: { id: message.id },
          data: {
            content: mentioned.length
              ? { ...content, mentions: mentioned.map((member) => member.userId) }
              : content,
          },
          include: { sentBy: true },
        })
        ee.emit("channel.event", {
          type: "update",
          channelId: channel.id,
          message: updated,
        } satisfies ChannelEvent)
        return send(res, 200, { message: publicMessage(updated) })
      }

      // DELETE /api/v1/channels/{channelId}/messages/{messageId}
      if (req.method === "DELETE") {
        if (message.sentById !== a.membership.id) {
          throw new HttpError(403, "You can only delete messages your app sent")
        }
        await prisma.message.delete({ where: { id: message.id } })
        ee.emit("channel.event", {
          type: "delete",
          channelId: channel.id,
          messageIds: [message.id],
          replyToIds: message.inReplyToId ? [message.inReplyToId] : [],
        } satisfies ChannelEvent)
        return send(res, 200, { deletedId: message.id })
      }
    }

    if (parts.length === 3 && parts[2] === "messages") {
      const channel = await getChannel(a, parts[1]!)

      if (req.method === "GET") {
        const limit = pageLimit(url)
        const before = url.searchParams.get("before")
        const rows = await prisma.message.findMany({
          where: {
            channelId: channel.id,
          },
          orderBy: [
            {
              createdAt: "desc",
            },
            {
              id: "desc",
            },
          ],
          take: limit,
          ...(before ? { cursor: { id: before }, skip: 1 } : {}),
          include: { sentBy: true },
        })
        return send(res, 200, { messages: rows.map(publicMessage) })
      }

      if (req.method === "POST") {
        const parsed = sendBody.safeParse(await readJson(req))
        if (!parsed.success) {
          throw new HttpError(
            400,
            parsed.error.issues[0]?.message ?? "Bad input"
          ) // bad apple
        }
        const { text, inReplyToId } = parsed.data
        const content = {
          blocks: parsed.data.blocks ?? [{ type: "text", content: text! }],
        }
        if (!messageWithinLimits(content)) {
          throw new HttpError(400, "Message is too long")
        }

        if (inReplyToId) {
          const parent = await prisma.message.findUnique({
            where: {
              id: inReplyToId,
            },
            select: {
              channelId: true,
            },
          })
          if (!parent || parent.channelId !== channel.id) {
            throw new HttpError(400, "Can't reply to that message")
          }
        }

        const tokenIds = new Set(
          content.blocks.flatMap((block: any) =>
            block?.type === "text" && typeof block.content === "string"
              ? [...block.content.matchAll(/<@([0-9a-fA-F-]{36})>/g)].map(
                  (m) => m[1]!
                )
              : []
          )
        )
        const mentioned = tokenIds.size
          ? await prisma.channelMembership.findMany({
              where: {
                channelId: channel.id,
                userId: {
                  in: [...tokenIds].slice(0, 100),
                },
                membership: {
                  deactivated: false,
                },
              },
              select: {
                userId: true,
              },
            })
          : []

        const message = await prisma.message.create({
          data: {
            channelId: channel.id,
            content: mentioned.length
              ? { ...content, mentions: mentioned.map((m) => m.userId) }
              : content,
            sentById: a.membership.id,
            inReplyToId,
          },
          include: {
            sentBy: true,
            inReplyTo: replyPreview,
            _count: {
              select: {
                replies: true,
              },
            },
          },
        })

        void dispatchAppWebhooks({
          channelId: channel.id,
          message,
          mentionedMembershipIds: mentioned.map((member) => member.userId),
          inReplyToId,
        }).catch((error) => {
          console.error("App webhook dispatch failed:", error)
        })

        ee.emit("channel.event", {
          type: "message",
          channelId: message.channelId,
          message,
        } satisfies ChannelEvent)

        return send(res, 201, { message: publicMessage(message) })
      }
    }
  }

  throw new HttpError(404, "Not found")
}

export async function handlePublicApi(
  req: IncomingMessage,
  res: ServerResponse
) {
  try {
    await route(req, res)
  } catch (error) {
    if (error instanceof HttpError) {
      return send(res, error.status, { error: error.message })
    }
    console.error("PUBLIC API errored", error)
    send(res, 500, { error: "Internal server error" })
  }
}
