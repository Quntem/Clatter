import z from "zod"
import { authProcedure, t } from "../trpc"
import {
  ChannelRole,
  ChannelVisibility,
  ReplyType,
} from "../generated/prisma/enums"
import { prisma } from "../prisma"
import { TRPCError } from "@trpc/server"
import { EventEmitter, on } from "events"
import type { Message } from "../generated/prisma/client"
import { LIMITS, messageWithinLimits } from "../limits"
import { AccessToken } from "livekit-server-sdk"

export const ee = new EventEmitter()

export type ChannelEvent =
  | { type: "message"; channelId: string; message: Message }
  | { type: "update"; channelId: string; message: Message }
  | {
      type: "delete"
      channelId: string
      messageIds: string[]
      replyToIds: string[]
    }
  | { type: "read"; channelId: string; membershipId: string; readAt: Date }
  | { type: "typing"; channelId: string; membershipId: string }
  | {
      type: "reaction"
      channelId: string
      messageId: string
      reactions: Record<string, string[]>
    }

export const replyPreview = {
  select: {
    id: true,
    content: true,
    sentBy: {
      select: {
        name: true,
      },
    },
  },
} as const

async function assertChannelAccess(channelId: string, userId: string) {
  const channel = await prisma.channel.findUnique({
    where: {
      id: channelId,
    },
    select: {
      workspaceId: true,
      visibility: true,
      members: {
        select: {
          userId: true,
        },
      },
    },
  })
  if (!channel) {
    throw new TRPCError({ message: "Channel not found", code: "NOT_FOUND" })
  }

  const membership = await prisma.workspaceMembership.findFirst({
    where: {
      workspaceId: channel.workspaceId,
      userId,
      deactivated: false,
    },
  })

  const connectedWorkspaceAccess =
    channel.visibility === ChannelVisibility.PUBLIC
      ? await prisma.externalChannelConnection.findFirst({
          where: {
            channelId,
            accepted: true,
            workspace: {
              memberships: {
                some: {
                  userId,
                  deactivated: false,
                },
              },
            },
          },
        })
      : null

  if (!membership && !connectedWorkspaceAccess) {
    throw new TRPCError({ message: "Unauthorized", code: "UNAUTHORIZED" })
  }
  if (
    channel.visibility !== ChannelVisibility.PUBLIC &&
    membership &&
    !channel.members.some((member) => member.userId === membership.id)
  ) {
    throw new TRPCError({
      message: "You are not a member of this private channel",
      code: "FORBIDDEN",
    })
  }
}

export async function dispatchAppWebhooks({
  channelId,
  message,
  mentionedMembershipIds,
  inReplyToId,
}: {
  channelId: string
  message: Message
  mentionedMembershipIds: string[]
  inReplyToId?: string
}) {
  const channel = await prisma.channel.findUnique({
    where: { id: channelId },
    select: {
      visibility: true,
      members: {
        select: {
          userId: true,
          membership: {
            select: {
              appId: true,
              app: { select: { webhooks: true, webhookSecret: true } },
            },
          },
        },
      },
    },
  })
  if (!channel) return

  const repliedToApp = inReplyToId
    ? await prisma.message.findUnique({
        where: { id: inReplyToId },
        select: { sentBy: { select: { appId: true } }, content: true },
      })
    : null

  const deliveries: Promise<unknown>[] = []
  for (const member of channel.members) {
    const appId = member.membership.appId
    if (!appId || member.userId === message.sentById) continue

    const eventTypes = new Set<string>()
    if (
      (channel.visibility === ChannelVisibility.DIRECT ||
        channel.visibility === ChannelVisibility.APP) &&
      channel.members.length === 2
    ) {
      eventTypes.add("app.directmessage")
    }
    if (mentionedMembershipIds.includes(member.userId)) {
      eventTypes.add("app.mention")
    }
    if (repliedToApp?.sentBy.appId === appId) {
      eventTypes.add("app.message.reply")
    }
    const parentMentions =
      repliedToApp?.content &&
      typeof repliedToApp.content === "object" &&
      !Array.isArray(repliedToApp.content) &&
      "mentions" in repliedToApp.content &&
      Array.isArray(repliedToApp.content.mentions)
        ? repliedToApp.content.mentions
        : []
    if (parentMentions.includes(member.userId)) {
      eventTypes.add("app.mention.reply")
    }

    for (const webhook of member.membership.app?.webhooks ?? []) {
      if (
        typeof webhook !== "object" ||
        webhook === null ||
        !("type" in webhook) ||
        !("url" in webhook) ||
        typeof webhook.type !== "string" ||
        typeof webhook.url !== "string" ||
        !eventTypes.has(webhook.type)
      )
        continue

      deliveries.push(
        fetch(webhook.url, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-clatter-webhook-secret":
              member.membership.app?.webhookSecret ?? "",
            "x-clatter-membership-id": member.userId,
          },
          body: JSON.stringify({
            eventType: webhook.type,
            content: message,
            channelId,
          }),
        }).then((response) => {
          if (!response.ok) {
            throw new Error(`Webhook returned HTTP ${response.status}`)
          }
        })
      )
    }
  }

  const results = await Promise.allSettled(deliveries)
  for (const result of results) {
    if (result.status === "rejected") {
      console.error("App webhook delivery failed:", result.reason)
    }
  }
}

export const channelsRouter = t.router({
  appHomeLoad: authProcedure
    .input(z.object({ channelId: z.string() }))
    .query(async ({ ctx, input }) => {
      const channel = await prisma.channel.findUnique({
        where: { id: input.channelId },
        select: {
          id: true,
          visibility: true,
          members: {
            select: {
              userId: true,
              membership: {
                select: {
                  id: true,
                  userId: true,
                  deactivated: true,
                  app: {
                    select: {
                      configOptions: true,
                      webhooks: true,
                      webhookSecret: true,
                    },
                  },
                },
              },
            },
          },
        },
      })
      const member = channel?.members.find(
        ({ membership }) =>
          membership.userId === ctx.user.id && !membership.deactivated
      )
      const appMember = channel?.members.find(
        ({ membership }) => membership.app !== null
      )
      if (!channel || channel.visibility !== ChannelVisibility.APP || !member) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "App home unavailable",
        })
      }
      const app = appMember?.membership.app
      const configOptions = app?.configOptions
      if (
        !app ||
        typeof configOptions !== "object" ||
        configOptions === null ||
        !("appHome" in configOptions) ||
        typeof configOptions.appHome !== "object" ||
        configOptions.appHome === null ||
        !("enabled" in configOptions.appHome) ||
        configOptions.appHome.enabled !== true
      ) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "App home is disabled",
        })
      }

      const webhook = app.webhooks.find(
        (item) =>
          typeof item === "object" &&
          item !== null &&
          "type" in item &&
          item.type === "apphome.load" &&
          "url" in item &&
          typeof item.url === "string"
      )
      const webhookUrl =
        webhook && typeof webhook === "object" && "url" in webhook &&
        typeof webhook.url === "string"
          ? webhook.url
          : undefined
      if (!webhookUrl) return { blocks: [] }

      const response = await fetch(webhookUrl, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-clatter-webhook-secret": app.webhookSecret ?? "",
          "x-clatter-membership-id": appMember!.membership.id,
        },
        body: JSON.stringify({
          eventType: "apphome.load",
          content: { membershipId: member.membership.id },
        }),
      })
      if (!response.ok) {
        throw new TRPCError({
          code: "BAD_GATEWAY",
          message: `App home webhook returned HTTP ${response.status}`,
        })
      }
      const result: unknown = await response.json()
      if (
        typeof result !== "object" ||
        result === null ||
        !("blocks" in result) ||
        !Array.isArray(result.blocks)
      ) {
        throw new TRPCError({
          code: "BAD_GATEWAY",
          message: "App home webhook must return a blocks array",
        })
      }
      return { blocks: result.blocks }
    }),

  appHomeAction: authProcedure
    .input(
      z.object({
        channelId: z.string(),
        blockType: z.enum(["buttonrow", "dialog", "select"]),
        actionId: z.string().optional(),
        value: z.string().optional(),
        includeValues: z.record(z.string(), z.string()).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const channel = await prisma.channel.findUnique({
        where: { id: input.channelId },
        select: {
          id: true,
          visibility: true,
          members: {
            select: {
              membership: {
                select: {
                  id: true,
                  userId: true,
                  deactivated: true,
                  app: {
                    select: {
                      configOptions: true,
                      webhooks: true,
                      webhookSecret: true,
                    },
                  },
                },
              },
            },
          },
        },
      })
      const member = channel?.members.find(
        ({ membership }) =>
          membership.userId === ctx.user.id && !membership.deactivated
      )?.membership
      const appMembership = channel?.members.find(
        ({ membership }) => membership.app !== null
      )?.membership
      const app = appMembership?.app
      if (
        !channel ||
        channel.visibility !== ChannelVisibility.APP ||
        !member ||
        !app
      ) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "App home unavailable",
        })
      }
      const configOptions = app.configOptions
      if (
        typeof configOptions !== "object" ||
        configOptions === null ||
        !("appHome" in configOptions) ||
        typeof configOptions.appHome !== "object" ||
        configOptions.appHome === null ||
        !("enabled" in configOptions.appHome) ||
        configOptions.appHome.enabled !== true
      ) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "App home is disabled",
        })
      }
      if (
        (input.blockType === "select" && input.value === undefined) ||
        (input.blockType !== "select" && !input.actionId)
      ) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Invalid app home action",
        })
      }

      const content = {
        blockType: input.blockType,
        ...(input.actionId ? { actionId: input.actionId } : {}),
        ...(input.value !== undefined ? { value: input.value } : {}),
        membershipId: member.id,
        eventType: input.blockType === "select" ? "onChange" : "action",
        ...(input.blockType !== "select"
          ? { includeValues: input.includeValues ?? {} }
          : {}),
      }
      const deliveries = app.webhooks.flatMap((webhook) =>
        typeof webhook === "object" &&
        webhook !== null &&
        "type" in webhook &&
        webhook.type === "apphome.action" &&
        "url" in webhook &&
        typeof webhook.url === "string"
          ? [
              fetch(webhook.url, {
                method: "POST",
                headers: {
                  "content-type": "application/json",
                  "x-clatter-webhook-secret": app.webhookSecret ?? "",
                  "x-clatter-membership-id": appMembership.id,
                },
                body: JSON.stringify({
                  eventType: "apphome.action",
                  channelId: channel.id,
                  content,
                }),
              }),
            ]
          : []
      )
      const results = await Promise.allSettled(deliveries)
      let returnedBlocks: unknown[] | undefined
      for (const result of results) {
        if (result.status === "rejected") {
          console.error("App home action webhook failed:", result.reason)
        } else if (!result.value.ok) {
          console.error(
            `App home action webhook failed: HTTP ${result.value.status}`
          )
        } else {
          try {
            const responseBody: unknown = await result.value.json()
            if (
              returnedBlocks === undefined &&
              typeof responseBody === "object" &&
              responseBody !== null &&
              "blocks" in responseBody &&
              Array.isArray(responseBody.blocks)
            ) {
              returnedBlocks = responseBody.blocks
            }
          } catch {
            // Action webhooks can omit a response body when they do not update the home.
          }
        }
      }
      return {
        delivered: deliveries.length,
        ...(returnedBlocks !== undefined ? { blocks: returnedBlocks } : {}),
      }
    }),

  update: authProcedure
    .input(
      z
        .object({
          channelId: z.string(),
          name: z
            .string()
            .toLowerCase()
            .trim()
            .regex(/^\S+$/, "Spaces are not allowed")
            .max(LIMITS.channelName)
            .optional(),
          visibility: z
            .enum([ChannelVisibility.PUBLIC, ChannelVisibility.PRIVATE])
            .optional(),
          replyType: z.enum(ReplyType).optional(),
        })
        .refine(
          (input) =>
            input.name !== undefined ||
            input.visibility !== undefined ||
            input.replyType !== undefined,
          {
            message: "Provide a channel name, visibility or reply type",
          }
        )
    )
    .mutation(async ({ input, ctx }) => {
      const channel = await prisma.channel.findUnique({
        where: { id: input.channelId },
        include: {
          members: true,
          workspace: { include: { memberships: true } },
        },
      })
      if (!channel)
        throw new TRPCError({ message: "Channel not found", code: "NOT_FOUND" })

      const membership = channel.workspace.memberships.find(
        (member) => member.userId === ctx.user.id && !member.deactivated
      )
      const channelMembership =
        membership &&
        channel.members.find((member) => member.userId === membership.id)
      if (!channelMembership || channelMembership.role !== "ADMIN") {
        throw new TRPCError({
          message: "Only channel admins can update channel settings",
          code: "FORBIDDEN",
        })
      }

      return prisma.channel.update({
        where: { id: channel.id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.replyType !== undefined
            ? { replyType: input.replyType }
            : {}),
          ...(input.visibility !== undefined
            ? { visibility: input.visibility }
            : {}),
        },
      })
    }),

  create: authProcedure
    .input(
      z.object({
        name: z
          .string()
          .toLowerCase()
          .regex(/^\S+$/, "Spaces are not allowed")
          .max(LIMITS.channelName),
        visibility: z.enum(ChannelVisibility),
        workspaceId: z.string(),
        parentChannelId: z.string().optional(),
        default: z.boolean().default(false),
      })
    )
    .mutation(async (opts) => {
      const workspace = await prisma.workspace.findUnique({
        where: {
          id: opts.input.workspaceId,
        },
        include: {
          memberships: true,
        },
      })

      if (!workspace) {
        throw new TRPCError({
          message: "Workspace not found",
          code: "NOT_FOUND",
        })
      }

      const membership = workspace.memberships.find(
        (member) => member.userId === opts.ctx.user.id && !member?.deactivated
      )

      if (!membership) {
        throw new TRPCError({
          message: "Unauthorized",
          code: "UNAUTHORIZED",
        })
      }

      if (opts.input.parentChannelId) {
        const parentChannel = prisma.channel.findUnique({
          where: {
            id: opts.input.parentChannelId,
          },
        })
        if (!parentChannel) {
          throw new TRPCError({
            message: "Parent channel not found",
            code: "NOT_FOUND",
          })
        }
      }

      const channel = await prisma.channel.create({
        data: {
          name: opts.input.name,
          visibility: opts.input.visibility,
          workspaceId: opts.input.workspaceId,
          parentChannelId: opts.input.parentChannelId,
          default: opts.input.default,
          members: {
            create: {
              userId: membership.id,
              role: "ADMIN",
            },
          },
        },
        include: {
          subChannels: true,
          parentChannel: true,
          members: {
            include: {
              membership: true,
            },
          },
        },
      })

      if (opts.input.default) {
        for (var member of workspace.memberships.filter(
          (ms) => ms.id !== membership.id
        )) {
          const channelMembership = await prisma.channelMembership.create({
            data: {
              userId: member.id,
              role: "MEMBER",
              channelId: channel.id,
            },
          })
        }
      }

      return channel
    }),

  get: authProcedure
    .input(
      z.object({
        id: z.string(),
      })
    )
    .query(async (opts) => {
      const channel = await prisma.channel.findUnique({
        where: {
          id: opts.input.id,
        },
        include: {
          subChannels: true,
          parentChannel: true,
          workspace: {
            select: {
              readReceipts: true,
            },
          },
          documents: {
            omit: {
              content: true,
            },
          },
          members: {
            include: {
              membership: {
                include: {
                  user: true,
                  app: true,
                },
              },
            },
          },
          messages: {
            where: {
              OR: [
                { inReplyToId: null },
                { channel: { replyType: "DIRECT" as const } },
              ],
            },
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            take: 51,
            include: {
              sentBy: true,
              inReplyTo: replyPreview,
              _count: {
                select: {
                  replies: true,
                },
              },
            },
          },
          externalConnections: {
            include: {
              workspace: true,
            },
          },
        },
      })

      if (!channel) {
        throw new TRPCError({
          message: "Channel not found",
          code: "NOT_FOUND",
        })
      }

      const membership = await prisma.workspaceMembership.findFirst({
        where: {
          workspaceId: channel.workspaceId,
          userId: opts.ctx.user.id,
          deactivated: false,
        },
      })

      const connectedWorkspaceAccess =
        channel.visibility === ChannelVisibility.PUBLIC
          ? await prisma.externalChannelConnection.findFirst({
              where: {
                channelId: channel.id,
                accepted: true,
                workspace: {
                  memberships: {
                    some: { userId: opts.ctx.user.id, deactivated: false },
                  },
                },
              },
            })
          : null

      if (!membership && !connectedWorkspaceAccess) {
        throw new TRPCError({
          message: "Unauthorized",
          code: "UNAUTHORIZED",
        })
      }

      if (channel.visibility !== ChannelVisibility.PUBLIC && membership) {
        const isChannelMember = channel.members.some(
          (member) => member.userId === membership.id
        )

        if (!isChannelMember) {
          throw new TRPCError({
            message: "You are not a member of this private channel",
            code: "FORBIDDEN",
          })
        }
      }

      if (!channel.workspace.readReceipts) {
        channel.members.forEach((member) => {
          member.lastReadAt = null
        })
      }

      const hasMoreMessages = channel.messages.length > 50
      const messages = channel.messages.slice(0, 50).reverse()
      return { ...channel, messages, hasMoreMessages }
    }),

  getPinnedMessages: authProcedure
    .input(z.object({ channelId: z.string() }))
    .query(async (opts) => {
      await assertChannelAccess(opts.input.channelId, opts.ctx.user.id)
      return prisma.message.findMany({
        where: { channelId: opts.input.channelId, pinned: true },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        include: { sentBy: true },
      })
    }),

  messagesBefore: authProcedure
    .input(z.object({ channelId: z.string(), beforeId: z.string() }))
    .query(async (opts) => {
      await assertChannelAccess(opts.input.channelId, opts.ctx.user.id)

      const before = await prisma.message.findFirst({
        where: {
          id: opts.input.beforeId,
          channelId: opts.input.channelId,
        },
        select: {
          id: true,
          createdAt: true,
        },
      })
      if (!before) {
        throw new TRPCError({ message: "Message not found", code: "NOT_FOUND" })
      }

      const rows = await prisma.message.findMany({
        where: {
          channelId: opts.input.channelId,
          AND: [
            {
              OR: [
                { inReplyToId: null },
                { channel: { replyType: "DIRECT" as const } },
              ],
            },
            {
              OR: [
                {
                  createdAt: {
                    lt: before.createdAt,
                  },
                },
                {
                  createdAt: before.createdAt,
                  id: {
                    lt: before.id,
                  },
                },
              ],
            },
          ],
        },
        orderBy: [
          {
            createdAt: "desc",
          },
          {
            id: "desc",
          },
        ],
        take: 51,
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

      return {
        messages: rows.slice(0, 50).reverse(),
        hasMore: rows.length > 50,
      }
    }),

  thread: authProcedure
    .input(z.object({ channelId: z.string(), messageId: z.string() }))
    .query(async (opts) => {
      await assertChannelAccess(opts.input.channelId, opts.ctx.user.id)

      const [root, replies] = await Promise.all([
        prisma.message.findFirst({
          where: {
            id: opts.input.messageId,
            channelId: opts.input.channelId,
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
        }),
        prisma.message.findMany({
          where: {
            channelId: opts.input.channelId,
            inReplyToId: opts.input.messageId,
          },
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
          include: {
            sentBy: true,
            inReplyTo: replyPreview,
            _count: {
              select: {
                replies: true,
              },
            },
          },
        }),
      ])

      return { root, replies }
    }),

  markRead: authProcedure
    .input(z.object({ channelId: z.string() }))
    .mutation(async (opts) => {
      const channel = await prisma.channel.findUnique({
        where: {
          id: opts.input.channelId,
        },
        include: {
          workspace: {
            select: { readReceipts: true },
          },
        },
      })
      if (!channel) return null

      const membership = await prisma.workspaceMembership.findFirst({
        where: {
          workspaceId: channel.workspaceId,
          userId: opts.ctx.user.id,
          deactivated: false,
        },
      })
      if (!membership) return null

      const readAt = new Date()
      const updated = await prisma.channelMembership.updateMany({
        where: {
          channelId: channel.id,
          userId: membership.id,
        },
        data: {
          lastReadAt: readAt,
        },
      })
      if (updated.count && channel.workspace.readReceipts) {
        ee.emit("channel.event", {
          type: "read",
          channelId: channel.id,
          membershipId: membership.id,
          readAt,
        } satisfies ChannelEvent)
      }
      return readAt
    }),

  modifyPinned: authProcedure
    .input(z.object({ channelId: z.string(), pinnedState: z.boolean() }))
    .mutation(async (opts) => {
      const channel = await prisma.channel.findUnique({
        where: {
          id: opts.input.channelId,
        },
        include: { members: true },
      })
      if (!channel) return null

      const membership = await prisma.workspaceMembership.findFirst({
        where: {
          workspaceId: channel.workspaceId,
          userId: opts.ctx.user.id,
          deactivated: false,
        },
      })
      if (!membership) return null

      if (
        channel.visibility !== ChannelVisibility.PUBLIC &&
        !channel.members.some((member) => member.userId === membership.id)
      ) {
        throw new TRPCError({
          message: "You are not a member of this private channel",
          code: "FORBIDDEN",
        })
      }

      const updated = await prisma.channelMembership.updateMany({
        where: {
          channelId: channel.id,
          userId: membership.id,
        },
        data: {
          pinned: opts.input.pinnedState,
        },
      })
      return updated
    }),

  typing: authProcedure
    .input(z.object({ channelId: z.string() }))
    .mutation(async (opts) => {
      const channelMembership = await prisma.channelMembership.findFirst({
        where: {
          channelId: opts.input.channelId,
          membership: {
            userId: opts.ctx.user.id,
            deactivated: false,
          },
        },
        select: {
          userId: true,
        },
      })
      if (!channelMembership) return null

      ee.emit("channel.event", {
        type: "typing",
        channelId: opts.input.channelId,
        membershipId: channelMembership.userId,
      } satisfies ChannelEvent)
      return null
    }),

  unreadCounts: authProcedure
    .input(z.object({ workspaceId: z.string() }))
    .query(async (opts) => {
      const membership = await prisma.workspaceMembership.findUnique({
        where: {
          userId_workspaceId: {
            userId: opts.ctx.user.id,
            workspaceId: opts.input.workspaceId,
          },
        },
      })
      if (!membership || membership.deactivated) {
        return {} as Record<string, number>
      }

      const channelMemberships = await prisma.channelMembership.findMany({
        where: {
          userId: membership.id,
        },
        select: {
          channelId: true,
          lastReadAt: true,
          channel: {
            select: {
              visibility: true,
            },
          },
        },
      })

      const entries = await Promise.all(
        channelMemberships.map(async (cm) => {
          const count = await prisma.message.count({
            where: {
              channelId: cm.channelId,
              sentById: {
                not: membership.id,
              },
              ...(cm.lastReadAt ? { createdAt: { gt: cm.lastReadAt } } : {}),
              ...(cm.channel.visibility === ChannelVisibility.DIRECT
                ? {}
                : {
                    content: {
                      path: ["mentions"],
                      array_contains: [membership.id],
                    },
                  }),
            },
          })
          return [cm.channelId, count] as const
        })
      )
      return Object.fromEntries(entries.filter(([, count]) => count > 0))
    }),

  listenMentions: authProcedure
    .input(z.object({ workspaceId: z.string() }))
    .subscription(async function* (opts) {
      const membership = await prisma.workspaceMembership.findUnique({
        where: {
          userId_workspaceId: {
            userId: opts.ctx.user.id,
            workspaceId: opts.input.workspaceId,
          },
        },
      })
      if (!membership || membership.deactivated) {
        throw new TRPCError({ message: "Unauthorized", code: "UNAUTHORIZED" })
      }

      for await (const [data] of on(ee, "channel.event", {
        signal: opts.signal,
      })) {
        const event = data as ChannelEvent
        if (event.type !== "message") continue
        if (event.message.sentById === membership.id) continue

        const inChannel = await prisma.channelMembership.findFirst({
          where: {
            channelId: event.channelId,
            userId: membership.id,
          },
          select: {
            channel: {
              select: {
                name: true,
                visibility: true,
              },
            },
          },
        })
        if (!inChannel) continue

        const content = event.message.content as {
          mentions?: string[]
          blocks?: {
            type: string
            content?: string
          }[]
        } | null
        const direct = inChannel.channel.visibility === ChannelVisibility.DIRECT
        if (!direct && !content?.mentions?.includes(membership.id)) continue

        const sender = await prisma.workspaceMembership.findUnique({
          where: {
            id: event.message.sentById,
          },
          select: {
            name: true,
          },
        })
        const text =
          content?.blocks?.find((block) => block.type === "text")?.content ?? ""
        yield {
          channelId: event.channelId,
          channelName: inChannel.channel.name,
          direct,
          sender: sender?.name ?? "Someone",
          preview: text.replace(/<@[^>]+>/g, "@user").slice(0, 140),
        }
      }
    }),

  listenMessages: authProcedure
    .input(
      z.object({
        channelId: z.string(),
      })
    )
    .subscription(async function* (opts) {
      const channelId = opts.input.channelId
      const userId = opts.ctx.user.id
      const activeMember = {
        some: {
          userId,
          deactivated: false,
        },
      }
      const canRead = await prisma.channel.findFirst({
        where: {
          id: channelId,
          OR: [
            {
              members: {
                some: {
                  membership: {
                    userId,
                    deactivated: false,
                  },
                },
              },
            },
            {
              visibility: ChannelVisibility.PUBLIC,
              OR: [
                {
                  workspace: {
                    memberships: activeMember,
                  },
                },
                {
                  externalConnections: {
                    some: {
                      accepted: true,
                      workspace: {
                        memberships: activeMember,
                      },
                    },
                  },
                },
              ],
            },
          ],
        },
        select: { id: true },
      })
      if (!canRead) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Unauthorized" })
      }

      for await (const [data] of on(ee, "channel.event", {
        signal: opts.signal,
      })) {
        const event = data as ChannelEvent

        if (event.channelId === channelId) {
          yield event
        }
      }
    }),

  sendMessage: authProcedure
    .input(
      z.object({
        workspaceId: z.string(),
        channelId: z.string(),
        content: z
          .record(z.string(), z.any())
          .refine(messageWithinLimits, "Message is too long"),
        inReplyToId: z.string().optional(),
      })
    )
    .mutation(async (opts) => {
      const workspace = await prisma.workspace.findUnique({
        where: {
          id: opts.input.workspaceId,
        },
        include: {
          memberships: true,
        },
      })

      if (!workspace) {
        throw new TRPCError({
          message: "Workspace not found",
          code: "NOT_FOUND",
        })
      }

      const workspaceMembership = workspace.memberships.find(
        (member) => member.userId === opts.ctx.user.id && !member?.deactivated
      )

      if (!workspaceMembership || workspaceMembership.deactivated) {
        throw new TRPCError({
          message: "Unauthorized",
          code: "UNAUTHORIZED",
        })
      }

      const channel = await prisma.channel.findUnique({
        where: {
          id: opts.input.channelId,
        },
        include: {
          members: {
            include: {
              membership: {
                include: {
                  user: true,
                  app: true,
                },
              },
            },
          },
        },
      })

      if (!channel) {
        throw new TRPCError({
          message: "Channel not found",
          code: "NOT_FOUND",
        })
      }

      if (workspace.id !== channel.workspaceId) {
        const connected =
          channel.visibility === ChannelVisibility.PUBLIC
            ? await prisma.externalChannelConnection.findFirst({
                where: {
                  channelId: channel.id,
                  workspaceId: workspace.id,
                  accepted: true,
                },
              })
            : null
        if (!connected) {
          throw new TRPCError({ message: "Unauthorized", code: "UNAUTHORIZED" })
        }
      }

      let channelMembership = channel.members.find(
        (member) => member.userId === workspaceMembership.id
      )

      // Older connections may still have a host-workspace membership recorded.
      // Keep those existing joins usable while new joins use the connected workspace identity.
      if (!channelMembership && workspace.id !== channel.workspaceId) {
        const legacyMembership = await prisma.workspaceMembership.findUnique({
          where: {
            userId_workspaceId: {
              userId: opts.ctx.user.id,
              workspaceId: channel.workspaceId,
            },
          },
        })
        if (legacyMembership) {
          channelMembership = channel.members.find(
            (member) => member.userId === legacyMembership.id
          )
        }
      }

      if (!channelMembership) {
        throw new TRPCError({
          message: "Unauthorized",
          code: "UNAUTHORIZED",
        })
      }

      if (opts.input.inReplyToId) {
        const parent = await prisma.message.findUnique({
          where: { id: opts.input.inReplyToId },
          select: { channelId: true },
        })
        if (!parent || parent.channelId !== channel.id) {
          throw new TRPCError({
            message: "Can't reply to that message",
            code: "BAD_REQUEST",
          })
        }
      }

      const tokenIds = new Set<string>()
      for (const block of opts.input.content?.blocks ?? []) {
        if (block?.type === "text" && typeof block.content === "string") {
          for (const match of block.content.matchAll(/<@([0-9a-fA-F-]{36})>/g))
            tokenIds.add(match[1]!)
        }
      }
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

      const clientContent = { ...opts.input.content }
      delete clientContent.mentions

      const message = await prisma.message.create({
        data: {
          channelId: opts.input.channelId,
          content: mentioned.length
            ? {
                ...clientContent,
                mentions: mentioned.map((m) => m.userId),
              }
            : clientContent,
          sentById: workspaceMembership.id,
          inReplyToId: opts.input.inReplyToId,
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
        inReplyToId: opts.input.inReplyToId,
      }).catch((error) => {
        console.error("App webhook dispatch failed:", error)
      })

      ee.emit("channel.event", {
        type: "message",
        channelId: message.channelId,
        message,
      } satisfies ChannelEvent)

      return message
    }),

  messageAction: authProcedure
    .input(
      z.object({
        channelId: z.string(),
        messageId: z.string(),
        blockIndex: z.number().int().nonnegative(),
        actionId: z.string().min(1).optional(),
        value: z.string().optional(),
        includeValues: z.record(z.string(), z.string()).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const channel = await prisma.channel.findUnique({
        where: { id: input.channelId },
        select: {
          id: true,
          members: {
            select: {
              membership: {
                select: { id: true, userId: true, deactivated: true },
              },
            },
          },
        },
      })
      const clickedMembership = channel?.members.find(
        ({ membership }) =>
          membership.userId === ctx.user.id && !membership.deactivated
      )?.membership
      if (!channel || !clickedMembership) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Unauthorized" })
      }

      const message = await prisma.message.findFirst({
        where: { id: input.messageId, channelId: channel.id },
        select: {
          id: true,
          sentBy: {
            select: {
              id: true,
              appId: true,
              app: { select: { webhooks: true, webhookSecret: true } },
            },
          },
          content: true,
        },
      })
      if (!message) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Message not found" })
      }

      const blocks = (message.content as { blocks?: unknown[] } | null)?.blocks
      const block = blocks?.[input.blockIndex] as
        | {
            type?: unknown
            content?: {
              buttons?: unknown[]
              options?: unknown[]
              onChange?: { type?: unknown }
              action?: { type?: unknown; includeValues?: unknown }
              id?: unknown
              actionId?: unknown
              blocks?: unknown[]
            }
          }
        | undefined
      let webhookContent:
        | {
            blockType: "buttonrow"
            messageId: string
            actionId: string
            membershipId: string
            eventType: "action"
            includeValues: Record<string, string>
          }
        | {
            blockType: "dialog"
            messageId: string
            actionId: string
            membershipId: string
            eventType: "action"
            includeValues: Record<string, string>
          }
        | {
            blockType: "select"
            messageId: string
            actionId?: string
            value: string
            membershipId: string
            eventType: "onChange"
          }
      if (block?.type === "select") {
        const validValue =
          input.value !== undefined &&
          block.content?.options?.some(
            (option) =>
              typeof option === "object" &&
              option !== null &&
              "value" in option &&
              option.value === input.value
          )
        if (
          (block.content?.onChange?.type !== "webhookaction" &&
            block.content?.onChange?.type !== "webhookation") ||
          !validValue
        ) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Invalid message action",
          })
        }
        const actionId = block.content?.actionId ?? block.content?.id
        webhookContent = {
          blockType: "select",
          messageId: message.id,
          ...(typeof actionId === "string" ? { actionId } : {}),
          value: input.value!,
          membershipId: clickedMembership.id,
          eventType: "onChange",
        }
      } else {
        const button = block?.content?.buttons?.find((item) => {
          if (typeof item !== "object" || item === null || !("id" in item)) {
            return false
          }
          return item.id === input.actionId
        }) as
          | {
              action?: { type?: unknown; includeValues?: unknown }
            }
          | undefined
        const isDialog = block?.type === "dialog"
        const action = isDialog ? block.content?.action : button?.action
        const actionId = isDialog ? block.content?.id : input.actionId
        if (
          (block?.type !== "buttonrow" && !isDialog) ||
          (!isDialog && !button) ||
          action?.type !== "webhookaction" ||
          typeof actionId !== "string" ||
          input.actionId !== actionId
        ) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Invalid message action",
          })
        }
        const requestedIds = Array.isArray(action?.includeValues)
          ? action.includeValues.filter(
              (id): id is string => typeof id === "string"
            )
          : []
        const includeValues: Record<string, string> = {}
        const valueBlocks = isDialog ? block?.content?.blocks : blocks
        for (const id of requestedIds) {
          const valueBlock = valueBlocks?.find((candidate) => {
            if (typeof candidate !== "object" || candidate === null)
              return false
            const candidateBlock = candidate as {
              type?: unknown
              content?: {
                id?: unknown
                actionId?: unknown
                options?: unknown[]
              }
            }
            return (
              (candidateBlock.type === "select" ||
                candidateBlock.type === "input") &&
              (candidateBlock.type === "select"
                ? (candidateBlock.content?.actionId ??
                  candidateBlock.content?.id)
                : candidateBlock.content?.id) === id
            )
          }) as
            { type?: unknown; content?: { options?: unknown[] } } | undefined
          const value = input.includeValues?.[id]
          if (
            typeof value === "string" &&
            (valueBlock?.type === "input" ||
              (valueBlock?.type === "select" &&
                valueBlock.content?.options?.some(
                  (option) =>
                    typeof option === "object" &&
                    option !== null &&
                    "value" in option &&
                    option.value === value
                )))
          ) {
            includeValues[id] = value
          }
        }
        webhookContent = {
          blockType: isDialog ? "dialog" : "buttonrow",
          messageId: message.id,
          actionId,
          membershipId: clickedMembership.id,
          eventType: "action",
          includeValues,
        }
      }

      if (!message.sentBy.appId || !message.sentBy.app) return { delivered: 0 }
      const webhookSecret = message.sentBy.app.webhookSecret ?? ""

      const deliveries = message.sentBy.app.webhooks.flatMap((webhook) =>
        typeof webhook === "object" &&
        webhook !== null &&
        "type" in webhook &&
        webhook.type === "message.action" &&
        "url" in webhook &&
        typeof webhook.url === "string"
          ? [
              fetch(webhook.url, {
                method: "POST",
                headers: {
                  "content-type": "application/json",
                  "x-clatter-webhook-secret": webhookSecret,
                  "x-clatter-membership-id": message.sentBy.id,
                },
                body: JSON.stringify({
                  eventType: "message.action",
                  channelId: channel.id,
                  content: webhookContent,
                }),
              }),
            ]
          : []
      )
      const results = await Promise.allSettled(deliveries)
      for (const result of results) {
        if (result.status === "rejected") {
          console.error("App webhook delivery failed:", result.reason)
        } else if (!result.value.ok) {
          console.error(
            `App webhook delivery failed: HTTP ${result.value.status}`
          )
        }
      }
      return { delivered: deliveries.length }
    }),

  delete: authProcedure
    .input(z.object({ channelId: z.string() }))
    .mutation(async (opts) => {
      const channel = await prisma.channel.findUnique({
        where: {
          id: opts.input.channelId,
        },
        include: {
          members: true,
          workspace: {
            include: {
              memberships: true,
            },
          },
        },
      })

      if (!channel) {
        throw new TRPCError({
          message: "Channel not found",
          code: "NOT_FOUND",
        })
      }

      const membership = channel.workspace.memberships.find(
        (member) => member.userId === opts.ctx.user.id && !member?.deactivated
      )

      if (!membership) {
        throw new TRPCError({
          message: "Unauthorized",
          code: "UNAUTHORIZED",
        })
      }

      const channelMembership = channel.members.find(
        (member) => member.userId === membership.id
      )

      if (
        !channelMembership ||
        (channelMembership.role == "MEMBER" && membership.role == "MEMBER") ||
        membership.role == "MEMBER"
      ) {
        throw new TRPCError({
          message: "Unauthorized",
          code: "UNAUTHORIZED",
        })
      }

      const deleted = await prisma.channel.delete({
        where: {
          id: channel.id,
        },
      })

      return deleted
    }),

  setArchived: authProcedure
    .input(z.object({ channelId: z.string(), archived: z.boolean() }))
    .mutation(async (opts) => {
      const channel = await prisma.channel.findUnique({
        where: {
          id: opts.input.channelId,
        },
        include: {
          members: true,
          workspace: {
            include: {
              memberships: true,
            },
          },
        },
      })

      if (!channel) {
        throw new TRPCError({
          message: "Channel not found",
          code: "NOT_FOUND",
        })
      }

      const membership = channel.workspace.memberships.find(
        (member) => member.userId === opts.ctx.user.id && !member?.deactivated
      )

      if (!membership) {
        throw new TRPCError({
          message: "Unauthorized",
          code: "UNAUTHORIZED",
        })
      }

      const channelMembership = channel.members.find(
        (member) => member.userId === membership.id
      )

      if (
        !channelMembership ||
        (channelMembership.role == "MEMBER" && membership.role == "MEMBER") ||
        membership.role == "MEMBER"
      ) {
        throw new TRPCError({
          message: "Unauthorized",
          code: "UNAUTHORIZED",
        })
      }

      const deleted = await prisma.channel.update({
        where: {
          id: channel.id,
        },
        data: {
          archived: opts.input.archived,
        },
      })

      return deleted
    }),

  editMessage: authProcedure
    .input(z.object({
      channelId: z.string(),
      messageId: z.string(),
      content: z.record(z.string(), z.any()).refine(messageWithinLimits, "Message is too long"),
    }))
    .mutation(async (opts) => {
      const message = await prisma.message.findUnique({
        where: { id: opts.input.messageId },
        include: { channel: { include: { members: true, workspace: { include: { memberships: true } } } } },
      })
      if (!message || message.channelId !== opts.input.channelId) {
        throw new TRPCError({ message: "Message not found", code: "NOT_FOUND" })
      }
      const membership = message.channel.workspace.memberships.find(
        (member) => member.userId === opts.ctx.user.id && !member.deactivated
      )
      if (!membership || message.sentById !== membership.id ||
          !message.channel.members.some((member) => member.userId === membership.id)) {
        throw new TRPCError({ message: "Unauthorized", code: "FORBIDDEN" })
      }
      const updated = await prisma.message.update({
        where: { id: message.id },
        data: { content: opts.input.content },
      })
      ee.emit("channel.event", { type: "update", channelId: message.channelId, message: updated } satisfies ChannelEvent)
      return updated
    }),

  deleteMessage: authProcedure
    .input(
      z.object({
        channelId: z.string(),
        messageIds: z.array(z.string()).min(1).max(100),
      })
    )
    .mutation(async (opts) => {
      const messageIds = [...new Set(opts.input.messageIds)]

      const channel = await prisma.channel.findUnique({
        where: { id: opts.input.channelId },
        include: {
          members: true,
          workspace: { include: { memberships: true } },
        },
      })

      if (!channel) {
        throw new TRPCError({ message: "Channel not found", code: "NOT_FOUND" })
      }

      const membership = channel.workspace.memberships.find(
        (member) => member.userId === opts.ctx.user.id && !member?.deactivated
      )

      if (!membership) {
        throw new TRPCError({ message: "Unauthorized", code: "UNAUTHORIZED" })
      }

      const channelMembership = channel.members.find(
        (member) => member.userId === membership.id
      )

      if (!channelMembership) {
        throw new TRPCError({ message: "Unauthorized", code: "UNAUTHORIZED" })
      }

      const messages = await prisma.message.findMany({
        where: { id: { in: messageIds }, channelId: channel.id },
        select: { id: true, sentById: true, inReplyToId: true },
      })

      if (messages.length !== messageIds.length) {
        throw new TRPCError({ message: "Message not found", code: "NOT_FOUND" })
      }

      const ownsAll = messages.every(
        (message) => message.sentById === membership.id
      )
      const isModerator = membership.role !== "MEMBER"

      if (!ownsAll && !isModerator) {
        throw new TRPCError({ message: "Unauthorized", code: "FORBIDDEN" })
      }

      await prisma.message.deleteMany({
        where: { id: { in: messageIds }, channelId: channel.id },
      })

      ee.emit("channel.event", {
        type: "delete",
        channelId: channel.id,
        messageIds,
        replyToIds: messages.flatMap((message) =>
          message.inReplyToId ? [message.inReplyToId] : []
        ),
      } satisfies ChannelEvent)

      return { deletedIds: messageIds }
    }),

  toggleReaction: authProcedure
    .input(
      z.object({
        workspaceId: z.string(),
        channelId: z.string(),
        messageId: z.string(),
        emoji: z
          .string()
          .regex(/^[0-9a-f]{1,6}(-[0-9a-f]{1,6})*$/)
          .max(LIMITS.reactionEmoji),
      })
    )
    .mutation(async (opts) => {
      const { workspaceId, channelId, messageId, emoji } = opts.input

      const membership = await prisma.workspaceMembership.findUnique({
        where: {
          userId_workspaceId: {
            userId: opts.ctx.user.id,
            workspaceId,
          },
        },
      })
      if (!membership || membership.deactivated) {
        throw new TRPCError({ message: "Unauthorized", code: "UNAUTHORIZED" })
      }

      const inChannel = await prisma.channelMembership.findFirst({
        where: {
          channelId,
          userId: membership.id,
        },
      })
      if (!inChannel) {
        throw new TRPCError({ message: "Unauthorized", code: "UNAUTHORIZED" })
      }

      const reactions = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "Message" WHERE id = ${messageId} FOR UPDATE`
        const message = await tx.message.findFirst({
          where: {
            id: messageId,
            channelId,
          },
          select: {
            reactions: true,
          },
        })
        if (!message) {
          throw new TRPCError({
            message: "Message not found",
            code: "NOT_FOUND",
          })
        }

        const current = {
          ...((message.reactions ?? {}) as Record<string, string[]>),
        }
        const users = current[emoji] ?? []
        if (users.includes(membership.id)) {
          const rest = users.filter((id) => id !== membership.id)
          if (rest.length) {
            current[emoji] = rest
          } else {
            delete current[emoji]
          }
        } else {
          if (
            !(emoji in current) &&
            Object.keys(current).length >= LIMITS.reactionsPerMessage
          ) {
            throw new TRPCError({
              message: "Too many different reactions on this message",
              code: "BAD_REQUEST",
            })
          }
          current[emoji] = [...users, membership.id]
        }

        await tx.message.update({
          where: {
            id: messageId,
          },
          data: {
            reactions: current,
          },
        })
        return current
      })

      ee.emit("channel.event", {
        type: "reaction",
        channelId,
        messageId,
        reactions,
      } satisfies ChannelEvent)

      return { reactions }
    }),

  removeUser: authProcedure
    .input(z.object({ membershipId: z.string() }))
    .mutation(async (opts) => {
      const targetChannelMembership = await prisma.channelMembership.findUnique(
        {
          where: {
            id: opts.input.membershipId,
          },
          include: {
            channel: {
              include: {
                members: true,
                workspace: {
                  include: {
                    memberships: true,
                  },
                },
              },
            },
          },
        }
      )

      if (!targetChannelMembership) {
        throw new TRPCError({
          message: "Membership not found",
          code: "NOT_FOUND",
        })
      }

      const actorMemberships = await prisma.workspaceMembership.findMany({
        where: {
          userId: opts.ctx.user.id,
          deactivated: false,
          OR: [
            { workspaceId: targetChannelMembership.channel.workspaceId },
            {
              workspace: {
                externalConnections: {
                  some: {
                    channelId: targetChannelMembership.channel.id,
                    accepted: true,
                  },
                },
              },
            },
          ],
        },
      })
      const actorChannelMembership = actorMemberships.find((membership) =>
        targetChannelMembership.channel.members.some(
          (member) => member.userId === membership.id
        )
      )

      if (!actorChannelMembership) {
        throw new TRPCError({
          message: "Unauthorized",
          code: "UNAUTHORIZED",
        })
      }

      const channelMembership = targetChannelMembership.channel.members.find(
        (member) => member.userId === actorChannelMembership.id
      )

      if (
        !channelMembership ||
        (channelMembership.role === "MEMBER" &&
          actorChannelMembership.role === "MEMBER" &&
          targetChannelMembership.id !== channelMembership.id) ||
        (actorChannelMembership.role === "MEMBER" &&
          targetChannelMembership.id !== channelMembership.id)
      ) {
        throw new TRPCError({
          message: "Unauthorized",
          code: "UNAUTHORIZED",
        })
      }

      const groupStillGrantsAccess = await prisma.groupChannelConnection.findFirst({
        where: {
          channelId: targetChannelMembership.channelId,
          group: {
            memberships: {
              some: {
                workspaceMembershipId: targetChannelMembership.userId,
              },
            },
          },
        },
        select: { id: true },
      })
      if (groupStillGrantsAccess) {
        throw new TRPCError({
          message: "Remove this person from the group to revoke their channel access",
          code: "FORBIDDEN",
        })
      }

      return await prisma.channelMembership.delete({
        where: {
          id: targetChannelMembership.id,
        },
      })
    }),

  updateUserRole: authProcedure
    .input(
      z.object({
        membershipId: z.string(),
        role: z.enum(ChannelRole),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const target = await prisma.channelMembership.findUnique({
        where: { id: input.membershipId },
        include: {
          channel: {
            include: {
              members: true,
              workspace: { include: { memberships: true } },
            },
          },
        },
      })
      if (!target) {
        throw new TRPCError({
          message: "Membership not found",
          code: "NOT_FOUND",
        })
      }

      const actor = target.channel.workspace.memberships.find(
        (member) => member.userId === ctx.user.id && !member.deactivated
      )
      const actorChannelMembership =
        actor &&
        target.channel.members.find((member) => member.userId === actor.id)
      if (!actorChannelMembership || actorChannelMembership.role !== "ADMIN") {
        throw new TRPCError({
          message: "Only channel admins can change member roles",
          code: "FORBIDDEN",
        })
      }

      return prisma.channelMembership.update({
        where: { id: target.id },
        data: { role: input.role },
      })
    }),

  addUser: authProcedure
    .input(
      z.object({
        userId: z.string(),
        channelId: z.string(),
        role: z.enum(ChannelRole),
      })
    )
    .mutation(async (opts) => {
      const channel = await prisma.channel.findUnique({
        where: {
          id: opts.input.channelId,
        },
        include: {
          members: true,
          workspace: {
            include: {
              memberships: true,
            },
          },
        },
      })

      if (!channel) {
        throw new TRPCError({
          message: "Channel not found",
          code: "NOT_FOUND",
        })
      }

      const membership = channel.workspace.memberships.find(
        (member) => member.userId === opts.ctx.user.id && !member?.deactivated
      )

      if (!membership || membership.deactivated) {
        throw new TRPCError({
          message: "Unauthorized",
          code: "UNAUTHORIZED",
        })
      }

      const channelMembership = channel.members.find(
        (member) => member.userId === membership.id
      )

      if (
        !channelMembership ||
        (channelMembership.role == "MEMBER" && membership.role == "MEMBER") ||
        membership.role == "MEMBER"
      ) {
        throw new TRPCError({
          message: "Unauthorized",
          code: "UNAUTHORIZED",
        })
      }

      const newMembership = await prisma.channelMembership.create({
        data: {
          userId: opts.input.userId,
          channelId: opts.input.channelId,
          role: opts.input.role,
        },
      })

      return newMembership
    }),

  joinPublicChannel: authProcedure
    .input(z.object({ channelId: z.string(), workspaceId: z.string() }))
    .mutation(async (opts) => {
      const workspace = await prisma.workspace.findUnique({
        where: {
          id: opts.input.workspaceId,
        },
        include: {
          memberships: true,
        },
      })

      if (!workspace) {
        throw new TRPCError({
          message: "Workspace not found",
          code: "NOT_FOUND",
        })
      }

      const membership = workspace.memberships.find(
        (member) => member.userId === opts.ctx.user.id && !member?.deactivated
      )

      if (!membership || membership.deactivated) {
        throw new TRPCError({
          message: "Unauthorized",
          code: "UNAUTHORIZED",
        })
      }

      const channel = await prisma.channel.findUnique({
        where: {
          id: opts.input.channelId,
        },

        include: {
          members: {
            include: {
              membership: true,
            },
          },
        },
      })

      if (!channel) {
        throw new TRPCError({
          message: "Channel not found",
          code: "NOT_FOUND",
        })
      }

      const isOwnWorkspace = channel.workspaceId === membership.workspaceId
      const externalConnection =
        !isOwnWorkspace && channel.visibility === "PUBLIC"
          ? await prisma.externalChannelConnection.findFirst({
              where: {
                channelId: channel.id,
                workspaceId: workspace.id,
                accepted: true,
              },
            })
          : null

      if (
        (!isOwnWorkspace && !externalConnection) ||
        channel.visibility !== "PUBLIC"
      ) {
        throw new TRPCError({
          message: "Unauthorized",
          code: "UNAUTHORIZED",
        })
      }

      const existingChannelMembership = channel.members.find(
        (item) => item.userId === membership.id
      )
      if (existingChannelMembership) return existingChannelMembership

      const newMembership = await prisma.channelMembership.create({
        data: {
          userId: membership.id,
          channelId: opts.input.channelId,
          role: "MEMBER",
        },
      })

      return newMembership
    }),

  createOrGetDirectMessage: authProcedure
    .input(
      z
        .object({
          userId: z.string().optional(),
          appId: z.string().optional(),
          workspaceId: z.string(),
        })
        .refine((input) => Boolean(input.userId) !== Boolean(input.appId), {
          message: "Provide either a userId or appId",
        })
    )
    .mutation(async (opts) => {
      const currentUserId = opts.ctx.user.id
      const targetUserId = opts.input.userId
      const workspaceId = opts.input.workspaceId

      if (targetUserId && currentUserId === targetUserId) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Cannot create a DM with yourself",
        })
      }

      const workspace = await prisma.workspace.findUnique({
        where: {
          id: workspaceId,
        },
        include: {
          memberships: true,
        },
      })

      if (!workspace) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Workspace not found",
        })
      }

      const currentMembership = workspace.memberships.find(
        (member) => member.userId === currentUserId
      )

      if (!currentMembership) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "You are not a member of this workspace",
        })
      }

      const targetMembership = workspace.memberships.find((member) =>
        opts.input.appId
          ? member.appId === opts.input.appId
          : member.userId === targetUserId
      )

      if (!targetMembership || targetMembership.deactivated) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Target is not an active member of this workspace",
        })
      }

      const channel = await prisma.channel.findFirst({
        where: {
          workspaceId,
          visibility: targetMembership.appId ? "APP" : "DIRECT",
          members: {
            every: {
              userId: {
                in: [currentMembership.id, targetMembership.id],
              },
            },
          },
          AND: [
            {
              members: {
                some: {
                  userId: currentMembership.id,
                },
              },
            },
            {
              members: {
                some: {
                  userId: targetMembership.id,
                },
              },
            },
          ],
        },
      })

      if (channel) {
        return channel
      }

      return await prisma.channel.create({
        data: {
          name:
            "direct_message_" +
            currentMembership.id +
            "_" +
            targetMembership.id,
          visibility: targetMembership.appId ? "APP" : "DIRECT",
          workspaceId,
          replyType: targetMembership.appId ? "THREAD" : "DIRECT",
          members: {
            createMany: {
              data: [
                {
                  userId: currentMembership.id,
                  role: "ADMIN",
                },
                {
                  userId: targetMembership.id,
                  role: "ADMIN",
                },
              ],
            },
          },
        },
      })
    }),

  addExternalConnection: authProcedure
    .input(
      z.object({
        channelId: z.string(),
        workspaceSlug: z.string().trim().min(1).max(LIMITS.workspaceSlug),
      })
    )
    .mutation(async (opts) => {
      const channel = await prisma.channel.findUnique({
        where: {
          id: opts.input.channelId,
        },
        include: {
          members: true,
          workspace: {
            include: {
              memberships: true,
            },
          },
        },
      })

      if (!channel) {
        throw new TRPCError({
          message: "Channel not found",
          code: "NOT_FOUND",
        })
      }

      const targetWorkspace = await prisma.workspace.findUnique({
        where: { slug: opts.input.workspaceSlug },
      })

      if (!targetWorkspace) {
        throw new TRPCError({
          message: "Workspace not found",
          code: "NOT_FOUND",
        })
      }
      if (targetWorkspace.id === channel.workspaceId) {
        throw new TRPCError({
          message: "This is already the channel's workspace",
          code: "BAD_REQUEST",
        })
      }

      const membership = channel.workspace.memberships.find(
        (member) => member.userId === opts.ctx.user.id && !member?.deactivated
      )

      if (!membership) {
        throw new TRPCError({
          message: "Unauthorized",
          code: "UNAUTHORIZED",
        })
      }

      const channelMembership = channel.members.find(
        (member) => member.userId === membership.id
      )

      if (!channelMembership || membership.role == "MEMBER") {
        throw new TRPCError({
          message: "Unauthorized",
          code: "UNAUTHORIZED",
        })
      }

      const existingConnection =
        await prisma.externalChannelConnection.findFirst({
          where: { channelId: channel.id, workspaceId: targetWorkspace.id },
        })
      if (existingConnection) {
        throw new TRPCError({
          message: "An invite for this workspace already exists",
          code: "CONFLICT",
        })
      }

      const connection = await prisma.externalChannelConnection.create({
        data: {
          channelId: channel.id,
          workspaceId: targetWorkspace.id,
        },
      })

      return connection
    }),

  getMeetingToken: authProcedure
    .input(z.object({ workspaceId: z.string(), channelId: z.string() }))
    .mutation(async (opts) => {
      const channel = await prisma.channel.findUnique({
        where: { id: opts.input.channelId },
        include: { workspace: { include: { memberships: true } } },
      })
      if (!channel || channel.workspaceId !== opts.input.workspaceId) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Channel not found" })
      }
      const membership = channel.workspace.memberships.find(
        (member) => member.userId === opts.ctx.user.id && !member.deactivated
      )
      if (!membership) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Unauthorized" })
      }
      if (channel.visibility !== ChannelVisibility.PUBLIC) {
        const inChannel = await prisma.channelMembership.findFirst({
          where: {
            channelId: channel.id,
            userId: membership.id,
          },
          select: {
            id: true,
          },
        })
        if (!inChannel) {
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "You are not a member of this channel",
          })
        }
      }
      const token = new AccessToken(
        process.env.LIVEKIT_API_KEY,
        process.env.LIVEKIT_API_SECRET,
        { identity: membership.id }
      )
      token.addGrant({
        roomJoin: true,
        room: `clatter_meeting_channel_${channel.id}`,
      })
      return await token.toJwt()
    }),

  saveMessage: authProcedure
    .input(z.object({
      messageId: z.string(),
      workspaceId: z.string()
    }))
    .mutation(async (opts) => {
      const message = await prisma.message.findUnique({
        where: {
          id: opts.input.messageId
        },
        include: {
          channel: {
            include: {
              members: {
                include: {
                  membership: true
                }
              }
            }
          }
        }
      })

      if (!message) {
        throw new TRPCError({
          message: "Not Found",
          code: "NOT_FOUND"
        })
      }
      if (message.channel.workspaceId !== opts.input.workspaceId) {
        throw new TRPCError({
          message: "Message not found",
          code: "NOT_FOUND",
        })
      }
      const ownMembership = await prisma.workspaceMembership.findUnique({
        where: {
          userId_workspaceId: {
            userId: opts.ctx.user.id,
            workspaceId: opts.input.workspaceId,
          },
        },
      })
      if (!ownMembership || ownMembership.deactivated) {
        throw new TRPCError({ message: "Unauthorized", code: "UNAUTHORIZED" })
      }
      if (
        message.channel.visibility !== ChannelVisibility.PUBLIC &&
        !message.channel.members.some((item) => item.userId === ownMembership.id)
      ) {
        throw new TRPCError({ message: "Unauthorized", code: "UNAUTHORIZED" })
      }
      return prisma.messageSave.upsert({
        where: {
          messageId_userId: { messageId: message.id, userId: ownMembership.id },
        },
        create: { messageId: message.id, userId: ownMembership.id },
        update: {},
      })
    }),

  deleteSavedMessage: authProcedure
    .input(z.object({
      saveId: z.string()
    }))
    .mutation(async (opts) => {
      const messageSave = await prisma.messageSave.findUnique({
        where: {
          id: opts.input.saveId
        },
        include: {
          user: true
        }
      })

      if (!messageSave || messageSave.user.userId !== opts.ctx.user.id) {
        throw new TRPCError({
          message: "Saved message not found",
          code: "NOT_FOUND",
        })
      }
      await prisma.messageSave.delete({ where: { id: messageSave.id } })
      return { success: true }
    }),

  setMessagePinState: authProcedure
    .input(z.object({
      messageId: z.string(),
      workspaceId: z.string(),
      pinned: z.boolean()
    }))
    .mutation(async (opts) => {
      const message = await prisma.message.findUnique({
        where: {
          id: opts.input.messageId
        },
        include: {
          channel: {
            include: {
              members: {
                include: {
                  membership: true
                }
              }
            }
          }
        }
      })

      if (!message) {
        throw new TRPCError({
          message: "Not Found",
          code: "NOT_FOUND"
        })
      }
      if (message.channel.workspaceId !== opts.input.workspaceId) {
        throw new TRPCError({
          message: "Message not found",
          code: "NOT_FOUND",
        })
      }

      const ownMembership = await prisma.workspaceMembership.findFirst({
        where: {
          workspaceId: opts.input.workspaceId,
          userId: opts.ctx.user.id,
          deactivated: false,
        },
      })
      if (!ownMembership) {
        throw new TRPCError({ message: "Unauthorized", code: "UNAUTHORIZED" })
      }

      if (
        message.channel.members.find((item) => item.userId === ownMembership.id)
          ?.role !== "ADMIN"
      ) {
        throw new TRPCError({ message: "Unauthorized", code: "UNAUTHORIZED" })
      }

      const newMessage = await prisma.message.update({
        where: {
          id: opts.input.messageId
        },
        data: {
          pinned: opts.input.pinned
        }
      })

      return newMessage
    })
})
