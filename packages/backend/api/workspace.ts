import { authProcedure, DEV_AUTH, publicProcedure, t } from "../trpc"
import { prisma } from "../prisma"
import { email, z } from "zod"
import { TRPCError } from "@trpc/server"
import {
  ChannelRole,
  ChannelVisibility,
  DocumentVisibility,
} from "../generated/prisma/enums"
import { LIMITS } from "../limits"
import { randomBytes } from "node:crypto"

async function requireManager(userId: string, workspaceId: string) {
  const membership = await prisma.workspaceMembership.findUnique({
    where: {
      userId_workspaceId: {
        userId,
        workspaceId,
      },
    },
  })
  if (!membership || membership.deactivated || membership.role === "MEMBER") {
    throw new TRPCError({ message: "Unauthorized", code: "UNAUTHORIZED" })
  }
  return membership
}

const linkUsable = (l: {
  revoked: boolean
  expiresAt: Date | null
  maxUses: number | null
  uses: number
}) =>
  !l.revoked &&
  (!l.expiresAt || l.expiresAt > new Date()) &&
  (l.maxUses === null || l.uses < l.maxUses)

const invalidLink = () =>
  new TRPCError({
    message: "This invite link is invalid or has expired",
    code: "NOT_FOUND",
  })

function presenceOf(
  member: { status: string; lastSeen: Date; deactivated: boolean },
  isSelf: boolean
) {
  {
    /* TODO: add appear offline, adding this line just for the future */
  }
  if (member.deactivated || member.status === "appearOffline")
    return "offline" as const
  if (!isSelf && Date.now() - member.lastSeen.getTime() > 90000)
    return "offline" as const
  return member.status === "away"
    ? ("away" as const)
    : member.status === "busy"
      ? ("busy" as const)
      : ("online" as const)
}

export const workspaceRouter = t.router({
  list: authProcedure.query(async (opts) => {
    return await prisma.workspaceMembership.findMany({
      where: {
        userId: opts.ctx.user.id,
        deactivated: false,
      },
      include: {
        workspace: true,
      },
      orderBy: [
        {
          position: "asc",
        },
        {
          workspace: {
            createdAt: "asc",
          },
        },
      ],
    })
  }),

  reorder: authProcedure
    .input(z.object({ workspaceIds: z.array(z.string()) }))
    .mutation(async (opts) => {
      await prisma.$transaction(
        opts.input.workspaceIds.map((workspaceId, index) =>
          prisma.workspaceMembership.updateMany({
            where: {
              userId: opts.ctx.user.id,
              workspaceId,
            },
            data: {
              position: index,
            },
          })
        )
      )
    }),

  getInvites: authProcedure.query(async (opts) => {
    return await prisma.workspaceInvite.findMany({
      where: {
        userId: opts.ctx.user.id,
      },
      include: {
        workspace: true,
      },
    })
  }),

  actionInvite: authProcedure
    .input(
      z.object({ action: z.enum(["ACCEPT", "REJECT"]), inviteId: z.string() })
    )
    .mutation(async (opts) => {
      const invite = await prisma.workspaceInvite.findFirst({
        where: {
          id: opts.input.inviteId,
          userId: opts.ctx.user.id,
          status: "PENDING",
        },
        include: {
          workspace: {
            include: {
              channels: true,
            },
          },
        },
      })
      if (!invite) {
        throw new TRPCError({ message: "Invite not found", code: "NOT_FOUND" })
      }

      if (opts.input.action === "REJECT") {
        return await prisma.workspaceInvite.update({
          where: {
            id: invite.id,
          },
          data: {
            status: "REJECTED",
          },
        })
      }

      return await prisma.$transaction(async (tx) => {
        const newMembership = await tx.workspaceMembership.upsert({
          where: {
            userId_workspaceId: {
              userId: invite.userId,
              workspaceId: invite.workspaceId,
            },
          },
          update: {},
          create: {
            userId: invite.userId,
            workspaceId: invite.workspaceId,
            name:
              opts.ctx.session.user.name ??
              opts.ctx.session.user.username ??
              "",
            role: "MEMBER",
          },
        })
        const updatedinvite = await tx.workspaceInvite.update({
          where: {
            id: invite.id,
          },
          data: {
            status: "ACCEPTED",
          },
        })
        for (var channel of invite.workspace.channels.filter(
          (ch) => ch.default
        )) {
          const channelMembership = await tx.channelMembership.create({
            data: {
              userId: newMembership.id,
              role: "MEMBER",
              channelId: channel.id,
            },
          })
        }
        return updatedinvite
      })
    }),

  create: authProcedure
    .input(
      z.object({
        name: z.string().trim().min(1).max(LIMITS.workspaceName),
        slug: z.string().trim().min(1).max(LIMITS.workspaceSlug),
        image: z.string().max(LIMITS.url).optional(),
      })
    )
    .mutation(async (opts) => {
      return await prisma.workspace.create({
        data: {
          name: opts.input.name,
          slug: opts.input.slug,
          memberships: {
            create: {
              userId: opts.ctx.user.id,
              name:
                opts.ctx.session.user.name ??
                opts.ctx.session.user.username ??
                "",
              role: "OWNER",
            },
          },
        },
      })
    }),

  get: authProcedure
    .input(
      z.object({
        slug: z.string(),
      })
    )
    .query(async (opts) => {
      const workspace = await prisma.workspace.findUnique({
        where: {
          slug: opts.input.slug,
        },
        include: {
          // documents: true,
          memberships: {
            include: {
              user: true,
              app: {
                omit: {
                  appSecret: true,
                  webhookSecret: true,
                },
              },
            },
          },
          groups: {
            include: {
              memberships: {
                include: {
                  workspaceMembership: true
                }
              }
            }
          },
          createdApps: {
            omit: {
              appSecret: true,
              webhookSecret: true,
            },
          },
          externalConnections: {
            include: {
              channel: {
                include: {
                  workspace: true,
                  members: { include: { membership: true } },
                  externalConnections: true,
                },
              },
            },
          },
          invites: {
            include: {
              user: true,
            },
          },
        },
      })

      if (!workspace) {
        throw new TRPCError({
          message: "Workspace not found",
          code: "NOT_FOUND",
        })
      }

      // Find the current user's workspace membership
      const membership = workspace.memberships.find(
        (member) => member.userId === opts.ctx.user.id && !member?.deactivated
      )

      if (!membership || membership.deactivated) {
        throw new TRPCError({
          message: "Unauthorized",
          code: "UNAUTHORIZED",
        })
      }

      if (membership.role == "MEMBER") {
        workspace.createdApps = []
      }

      // Get public channels and private channels
      // that the current user is a member of
      const channels = await prisma.channel.findMany({
        where: {
          workspaceId: workspace.id,
          OR: [
            // {
            //     visibility: ChannelVisibility.PUBLIC
            // },
            {
              members: {
                some: {
                  userId: membership.id,
                },
              },
            },
          ],
        },
        orderBy: [{ name: "asc" }, { id: "asc" }],
        include: {
          members: {
            include: {
              membership: true,
            },
          },
          externalConnections: true,
        },
      })

      const documents = await prisma.document.findMany({
        where: {
          workspaceId: workspace.id,
          OR: [
            {
              visibility: DocumentVisibility.PUBLIC,
            },
            {
              accesses: {
                some: {
                  userId: membership.id,
                },
              },
            },
          ],
        },
      })

      const availableChannels = await prisma.channel.findMany({
        where: {
          visibility: ChannelVisibility.PUBLIC,
          workspaceId: workspace.id,
        },
        orderBy: [{ name: "asc" }, { id: "asc" }],
        include: {
          members: {
            include: {
              membership: true,
            },
          },
          externalConnections: true,
        },
      })

      const connectedChannels = workspace.externalConnections
        .filter((connection) => connection.accepted)
        .map((connection) => connection.channel)
        .filter((channel) => channel.visibility === ChannelVisibility.PUBLIC)
      const joinedConnectedChannels = connectedChannels.filter((channel) =>
        channel.members.some(
          (member) => member.membership.userId === opts.ctx.user.id
        )
      )
      const availableConnectedChannels = connectedChannels.filter(
        (channel) =>
          !channel.members.some(
            (member) => member.membership.userId === opts.ctx.user.id
          )
      )

      return {
        ...workspace,
        memberships: workspace.memberships.map((member) => ({
          ...member,
          presence: presenceOf(member, member.userId === opts.ctx.user.id),
        })),
        channels: [...channels, ...joinedConnectedChannels],
        availableChannels: [
          ...availableChannels,
          ...availableConnectedChannels,
        ],
        documents: documents,
      }
    }),

  search: authProcedure
    .input(
      z.object({ slug: z.string(), query: z.string().trim().min(1).max(100) })
    )
    .query(async (opts) => {
      const workspace = await prisma.workspace.findUnique({
        where: { slug: opts.input.slug },
        include: {
          memberships: true,
          externalConnections: {
            where: { accepted: true },
            include: { channel: { include: { members: true } } },
          },
        },
      })

      if (!workspace) {
        throw new TRPCError({
          message: "Workspace not found",
          code: "NOT_FOUND",
        })
      }

      const membership = workspace.memberships.find(
        (member) => member.userId === opts.ctx.user.id && !member.deactivated
      )
      if (!membership) {
        throw new TRPCError({ message: "Unauthorized", code: "UNAUTHORIZED" })
      }

      const channels = await prisma.channel.findMany({
        where: {
          workspaceId: workspace.id,
          OR: [
            { visibility: ChannelVisibility.PUBLIC },
            { members: { some: { userId: membership.id } } },
          ],
        },
        select: { id: true, name: true, visibility: true },
      })
      const connectedChannels = workspace.externalConnections
        .map((connection) => connection.channel)
        .filter((channel) => channel.visibility === ChannelVisibility.PUBLIC)
        .map((channel) => ({
          id: channel.id,
          name: channel.name,
          visibility: channel.visibility,
        }))
      const accessibleChannels = [
        ...new Map(
          [...channels, ...connectedChannels].map((channel) => [
            channel.id,
            channel,
          ])
        ).values(),
      ]
      const rawQuery = opts.input.query.trim()
      const channelFilterMatch = rawQuery.match(/^channel:([^\s]+)\s*(.*)$/i)
      const channelFilter = channelFilterMatch
        ? accessibleChannels.find(
            (channel) =>
              channel.name.toLocaleLowerCase() ===
              channelFilterMatch[1]?.toLocaleLowerCase()
          )
        : undefined
      const query = (channelFilterMatch?.[2] ?? rawQuery).toLocaleLowerCase()
      const searchedChannels = channelFilterMatch
        ? channelFilter
          ? [channelFilter]
          : []
        : accessibleChannels
      const channelMatches = channelFilterMatch
        ? channelFilter
          ? [channelFilter]
          : []
        : query
          ? accessibleChannels
              .filter((channel) =>
                channel.name.toLocaleLowerCase().includes(query)
              )
              .slice(0, 10)
          : []
      const userMatches = query
        ? workspace.memberships
            .filter(
              (member) =>
                !member.deactivated &&
                member.name.toLocaleLowerCase().includes(query)
            )
            .slice(0, 10)
            .map(({ id, name, profilePicture }) => ({
              id,
              name,
              profilePicture,
            }))
        : []

      if (searchedChannels.length === 0 || !query) {
        return { channels: channelMatches, users: userMatches, messages: [] }
      }

      const recentMessages = await prisma.message.findMany({
        where: {
          channelId: { in: searchedChannels.map((channel) => channel.id) },
        },
        orderBy: { createdAt: "desc" },
        take: 1000,
        include: {
          sentBy: { select: { name: true } },
          channel: { select: { name: true } },
        },
      })
      const messages = recentMessages
        .filter((message) => {
          const content = message.content as {
            blocks?: Array<{ content?: unknown }>
          }
          const text =
            content.blocks
              ?.map((block) =>
                typeof block.content === "string" ? block.content : ""
              )
              .join(" ") ?? ""
          return text.toLocaleLowerCase().includes(query)
        })
        .slice(0, 10)
        .map((message) => ({
          id: message.id,
          channelId: message.channelId,
          channelName: message.channel.name,
          senderName: message.sentBy.name,
          createdAt: message.createdAt,
          preview:
            (
              message.content as { blocks?: Array<{ content?: unknown }> }
            ).blocks
              ?.map((block) =>
                typeof block.content === "string" ? block.content : ""
              )
              .join(" ") ?? "",
        }))

      return { channels: channelMatches, users: userMatches, messages }
    }),

  acceptExternalConnection: authProcedure
    .input(z.object({ connectionId: z.string() }))
    .mutation(async (opts) => {
      const connection = await prisma.externalChannelConnection.findUnique({
        where: { id: opts.input.connectionId },
        include: { workspace: { include: { memberships: true } } },
      })
      if (!connection) {
        throw new TRPCError({ message: "Invite not found", code: "NOT_FOUND" })
      }
      const membership = connection.workspace.memberships.find(
        (member) => member.userId === opts.ctx.user.id && !member.deactivated
      )
      if (!membership || membership.role === "MEMBER") {
        throw new TRPCError({ message: "Unauthorized", code: "UNAUTHORIZED" })
      }
      return prisma.externalChannelConnection.update({
        where: { id: connection.id },
        data: { accepted: true },
      })
    }),

  removeExternalConnection: authProcedure
    .input(z.object({ connectionId: z.string() }))
    .mutation(async (opts) => {
      const connection = await prisma.externalChannelConnection.findUnique({
        where: { id: opts.input.connectionId },
        include: {
          workspace: { include: { memberships: true } },
          channel: {
            include: {
              members: true,
              workspace: { include: { memberships: true } },
            },
          },
        },
      })
      if (!connection) {
        throw new TRPCError({
          message: "Connection not found",
          code: "NOT_FOUND",
        })
      }
      const targetWorkspaceMembership = connection.workspace.memberships.find(
        (member) => member.userId === opts.ctx.user.id && !member.deactivated
      )
      const sourceWorkspaceMembership =
        connection.channel.workspace.memberships.find(
          (member) => member.userId === opts.ctx.user.id && !member.deactivated
        )
      const canRemoveFromTarget =
        targetWorkspaceMembership && targetWorkspaceMembership.role !== "MEMBER"
      const canRemoveFromSource =
        sourceWorkspaceMembership &&
        sourceWorkspaceMembership.role !== "MEMBER" &&
        connection.channel.members.some(
          (member) => member.userId === sourceWorkspaceMembership.id
        )
      if (!canRemoveFromTarget && !canRemoveFromSource) {
        throw new TRPCError({ message: "Unauthorized", code: "UNAUTHORIZED" })
      }
      return prisma.externalChannelConnection.delete({
        where: { id: connection.id },
      })
    }),

  invite: authProcedure
    .input(
      z.object({ email: z.string().max(LIMITS.email), workspaceId: z.string() })
    )
    .mutation(async (opts) => {
      const workspace = await prisma.workspace.findUnique({
        where: {
          id: opts.input.workspaceId,
        },
        include: {
          memberships: {
            include: {
              user: true,
            },
          },
          externalConnections: true,
        },
      })

      if (!workspace) {
        throw new TRPCError({
          message: "Workspace not found",
          code: "NOT_FOUND",
        })
      }

      // Find the current user's workspace membership
      const membership = workspace.memberships.find(
        (member) => member.userId === opts.ctx.user.id && !member?.deactivated
      )

      if (!membership || membership.role == "MEMBER") {
        throw new TRPCError({
          message: "Unauthorized",
          code: "UNAUTHORIZED",
        })
      }

      const user = await prisma.user.findUnique({
        where: {
          email: opts.input.email,
        },
      })

      if (!user) {
        throw new TRPCError({
          message: "User not found",
          code: "NOT_FOUND",
        })
      }

      const invite = await prisma.workspaceInvite.create({
        data: {
          workspaceId: workspace.id,
          userId: user.id,
          invitedById: membership.id,
        },
      })

      return invite
    }),

  createInviteLink: authProcedure
    .input(
      z.object({
        workspaceId: z.string(),
        expiresInDays: z.number().int().min(1).max(90).optional(),
        maxUses: z.number().int().min(1).max(1000).optional(),
      })
    )
    .mutation(async (opts) => {
      const membership = await requireManager(
        opts.ctx.user.id,
        opts.input.workspaceId
      )
      return await prisma.workspaceInviteLink.create({
        data: {
          code: randomBytes(16).toString("base64url"),
          workspaceId: opts.input.workspaceId,
          createdById: membership.id,
          expiresAt: opts.input.expiresInDays
            ? new Date(Date.now() + opts.input.expiresInDays * 86400000)
            : null,
          maxUses: opts.input.maxUses ?? null,
        },
      })
    }),

  listInviteLinks: authProcedure
    .input(z.object({ workspaceId: z.string() }))
    .query(async (opts) => {
      await requireManager(opts.ctx.user.id, opts.input.workspaceId)
      const links = await prisma.workspaceInviteLink.findMany({
        where: {
          workspaceId: opts.input.workspaceId,
          revoked: false,
        },
        orderBy: {
          createdAt: "asc",
        },
      })
      return links.filter(linkUsable)
    }),

  revokeInviteLink: authProcedure
    .input(
      z.object({
        workspaceId: z.string(),
        linkId: z.string(),
      })
    )
    .mutation(async (opts) => {
      await requireManager(opts.ctx.user.id, opts.input.workspaceId)
      await prisma.workspaceInviteLink.updateMany({
        where: {
          id: opts.input.linkId,
          workspaceId: opts.input.workspaceId,
        },
        data: {
          revoked: true,
        },
      })
      return null
    }),

  getInviteLinkInfo: authProcedure
    .input(z.object({ code: z.string().max(64) }))
    .query(async (opts) => {
      const link = await prisma.workspaceInviteLink.findUnique({
        where: {
          code: opts.input.code,
        },
        include: {
          workspace: {
            select: {
              name: true,
            },
          },
        },
      })
      if (!link || !linkUsable(link)) {
        throw invalidLink()
      }
      const existing = await prisma.workspaceMembership.findUnique({
        where: {
          userId_workspaceId: {
            userId: opts.ctx.user.id,
            workspaceId: link.workspaceId,
          },
        },
      })
      return {
        name: link.workspace.name,
        alreadyMember: !!existing && !existing.deactivated,
        workspaceId: link.workspaceId,
      }
    }),

  joinViaLink: authProcedure
    .input(z.object({ code: z.string().max(64) }))
    .mutation(async (opts) => {
      const link = await prisma.workspaceInviteLink.findUnique({
        where: {
          code: opts.input.code,
        },
        include: {
          workspace: {
            include: {
              channels: true,
            },
          },
        },
      })
      if (!link || !linkUsable(link)) {
        throw invalidLink()
      }

      const existing = await prisma.workspaceMembership.findUnique({
        where: {
          userId_workspaceId: {
            userId: opts.ctx.user.id,
            workspaceId: link.workspaceId,
          },
        },
      })
      if (existing) {
        if (existing.deactivated) {
          throw new TRPCError({
            message: "Your account is deactivated in this workspace",
            code: "FORBIDDEN",
          })
        }
        return {
          slug: link.workspace.slug,
        }
      }

      await prisma.$transaction(async (tx) => {
        const updated = await tx.workspaceInviteLink.update({
          where: {
            id: link.id,
          },
          data: {
            uses: {
              increment: 1,
            },
          },
        })
        if (updated.maxUses !== null && updated.uses > updated.maxUses) {
          throw invalidLink()
        }
        const newMembership = await tx.workspaceMembership.create({
          data: {
            userId: opts.ctx.user.id,
            workspaceId: link.workspaceId,
            name:
              opts.ctx.session.user.name ??
              opts.ctx.session.user.username ??
              "",
            role: "MEMBER",
          },
        })
        for (var channel of link.workspace.channels.filter(
          (ch) => ch.default
        )) {
          const channelMembership = await tx.channelMembership.create({
            data: {
              userId: newMembership.id,
              role: "MEMBER",
              channelId: channel.id,
            },
          })
        }
      })

      return { slug: link.workspace.slug }
    }),

  update: authProcedure
    .input(
      z.object({
        workspaceId: z.string(),
        image: z.string().max(LIMITS.url).optional(),
        name: z.string().max(LIMITS.workspaceName).optional(),
        readReceipts: z.boolean().optional(),
      })
    )
    .mutation(async (opts) => {
      const workspace = await prisma.workspace.findUnique({
        where: {
          id: opts.input.workspaceId,
        },
        include: {
          memberships: {
            include: {
              user: true,
            },
          },
          externalConnections: true,
        },
      })

      if (!workspace) {
        throw new TRPCError({
          message: "Workspace not found",
          code: "NOT_FOUND",
        })
      }

      // Find the current user's workspace membership
      const membership = workspace.memberships.find(
        (member) => member.userId === opts.ctx.user.id && !member?.deactivated
      )

      if (!membership || membership.role == "MEMBER") {
        throw new TRPCError({
          message: "Unauthorized",
          code: "UNAUTHORIZED",
        })
      }

      const update = prisma.workspace.update({
        where: {
          id: opts.input.workspaceId,
        },
        data: {
          image: opts.input.image,
          name: opts.input.name,
          readReceipts: opts.input.readReceipts,
        },
      })

      return update
    }),

  heartbeat: authProcedure
    .input(z.object({ workspaceId: z.string() }))
    .mutation(async (opts) => {
      await prisma.workspaceMembership.updateMany({
        where: {
          userId: opts.ctx.user.id,
          workspaceId: opts.input.workspaceId,
          deactivated: false,
        },
        data: {
          lastSeen: new Date(),
        },
      })
    }),

  getMembership: authProcedure
    .input(z.object({ workspaceId: z.string() }))
    .query(async (opts) => {
      const membership = await prisma.workspaceMembership.findUnique({
        where: {
          userId_workspaceId: {
            userId: opts.ctx.user.id,
            workspaceId: opts.input.workspaceId,
          },
        },
        include: {
          user: true,
          channels: {
            include: {
              channel: {
                include: {
                  externalConnections: true,
                },
              },
            },
          },
          messageSaves: {
            include: {
              message: {
                include: {
                  channel: true,
                  sentBy: true,
                }
              },
            }
          }
        },
      })

      return membership
    }),

  getOtherMembership: authProcedure
    .input(z.object({ workspaceId: z.string(), membershipId: z.string() }))
    .query(async (opts) => {
      const ownMembership = await prisma.workspaceMembership.findUnique({
        where: {
          userId_workspaceId: {
            userId: opts.ctx.user.id,
            workspaceId: opts.input.workspaceId,
          },
        },
        select: { id: true, deactivated: true },
      })

      if (!ownMembership || ownMembership.deactivated) {
        throw new TRPCError({ message: "Unauthorized", code: "UNAUTHORIZED" })
      }

      const member = await prisma.workspaceMembership.findFirst({
        where: {
          id: opts.input.membershipId,
          workspaceId: opts.input.workspaceId,
        },
        select: {
          id: true,
          userId: true,
          name: true,
          profilePicture: true,
          role: true,
          status: true,
          lastSeen: true,
          deactivated: true,
          statusMessage: true,
          user: { select: { email: true } },
          channels: {
            where: {
              channel: {
                OR: [
                  { visibility: ChannelVisibility.PUBLIC },
                  { members: { some: { userId: ownMembership.id } } },
                ],
              },
            },
            select: {
              pinned: true,
              role: true,
              channel: { include: { externalConnections: true } },
            },
          },
        },
      })

      if (!member) return null

      const requesterChannelMemberships = member.channels.length
        ? await prisma.channelMembership.findMany({
            where: {
              userId: ownMembership.id,
              channelId: {
                in: member.channels.map(({ channel }) => channel.id),
              },
            },
            select: { channelId: true },
          })
        : []
      const requesterChannelIds = new Set(
        requesterChannelMemberships.map(({ channelId }) => channelId)
      )

      return {
        id: member.id,
        userId: member.userId,
        name: member.name,
        email: member.user?.email ?? null,
        profilePicture: member.profilePicture,
        role: member.role,
        presence: presenceOf(member, member.id === ownMembership.id),
        deactivated: member.deactivated,
        statusMessage: member.statusMessage,
        channels: member.channels.map((channelMembership) => ({
          ...channelMembership,
          isInCommon: requesterChannelIds.has(channelMembership.channel.id),
        })),
      }
    }),

  modifyUserActivation: authProcedure
    .input(
      z.object({
        membershipId: z.string(),
        action: z.enum(["ACTIVATE", "DEACTIVATE"]),
      })
    )
    .mutation(async (opts) => {
      const membership = await prisma.workspaceMembership.findUnique({
        where: {
          id: opts.input.membershipId,
        },
        include: {
          workspace: {
            include: {
              memberships: {
                include: {
                  user: true,
                },
              },
            },
          },
        },
      })

      if (!membership) {
        throw new TRPCError({
          message: "Membership not found",
          code: "NOT_FOUND",
        })
      }

      const ownMembership = membership.workspace.memberships.find(
        (member) => member.userId === opts.ctx.user.id && !member?.deactivated
      )

      if (!ownMembership || ownMembership.role == "MEMBER") {
        throw new TRPCError({
          message: "Unauthorized",
          code: "UNAUTHORIZED",
        })
      }

      const rank = { MEMBER: 0, MANAGER: 1, OWNER: 2 } as const
      if (
        ownMembership.deactivated ||
        rank[ownMembership.role] <= rank[membership.role]
      ) {
        throw new TRPCError({ message: "Unauthorized", code: "UNAUTHORIZED" })
      }

      const modified = await prisma.workspaceMembership.update({
        where: {
          id: opts.input.membershipId,
        },
        data: {
          deactivated: opts.input.action == "DEACTIVATE",
        },
      })

      return modified
    }),

  devAccounts: publicProcedure.query(async () => {
    if (!DEV_AUTH) return []
    const users = await prisma.user.findMany({
      where: {
        keystoneId: {
          startsWith: "dev_",
        },
      },
      orderBy: {
        createdAt: "asc",
      },
      take: 200,
      select: {
        keystoneId: true,
        email: true,
        username: true,
        keystoneObject: true,
      },
    })
    return users.map((user) => ({
      id: user.keystoneId,
      email: user.email,
      name:
        (user.keystoneObject as { name?: string } | null)?.name ??
        user.username ??
        user.email,
    }))
  }),

  addDevMember: authProcedure
    .input(
      z.object({
        workspaceId: z.string(),
        email: z.string().trim().max(LIMITS.email),
      })
    )
    .mutation(async (opts) => {
      if (!DEV_AUTH) {
        throw new TRPCError({
          message: "Dev auth is disabled",
          code: "FORBIDDEN",
        })
      }

      const own = await prisma.workspaceMembership.findUnique({
        where: {
          userId_workspaceId: {
            userId: opts.ctx.user.id,
            workspaceId: opts.input.workspaceId,
          },
        },
      })
      if (!own || own.deactivated || own.role === "MEMBER") {
        throw new TRPCError({ message: "Unauthorized", code: "UNAUTHORIZED" })
      }

      const { email, workspaceId } = opts.input
      const user = await prisma.user.findUnique({ where: { email } })
      if (!user || !user.keystoneId.startsWith("dev_")) {
        throw new TRPCError({
          message: "No dev account with that email.",
          code: "NOT_FOUND",
        })
      }
      const name =
        (user.keystoneObject as { name?: string } | null)?.name ??
        user.username ??
        email

      return prisma.workspaceMembership.upsert({
        where: {
          userId_workspaceId: {
            userId: user.id,
            workspaceId,
          },
        },
        update: { deactivated: false },
        create: { userId: user.id, workspaceId, name, role: "MEMBER" },
      })
    }),

  updateMembership: authProcedure
    .input(
      z.object({
        name: z.string().optional(),
        profilePicture: z.string().optional(),
        workspaceId: z.string(),
      })
    )
    .mutation(async (opts) => {
      const membership = await prisma.workspaceMembership.update({
        where: {
          userId_workspaceId: {
            userId: opts.ctx.user.id,
            workspaceId: opts.input.workspaceId,
          },
        },
        data: {
          name: opts.input.name,
          profilePicture: opts.input.profilePicture,
        },
      })
    }),

  createGroup: authProcedure
    .input(z.object({
      name: z.string(),
      workspaceId: z.string()
    }))
    .mutation(async (opts) => {
      const own = await prisma.workspaceMembership.findUnique({
        where: {
          userId_workspaceId: {
            userId: opts.ctx.user.id,
            workspaceId: opts.input.workspaceId,
          },
        },
      })

      if (!own || own.deactivated || own.role === "MEMBER") {
        throw new TRPCError({ message: "Unauthorized", code: "UNAUTHORIZED" })
      }

      const newGroup = await prisma.workspaceGroup.create({
        data: {
          name: opts.input.name.replaceAll(" ", "_").replaceAll("@", "").replaceAll("<", "").replaceAll(">", "").toLowerCase(),
          workspaceId: opts.input.workspaceId,
          displayName: opts.input.name
        }
      })

      return newGroup
    }),

  getGroup: authProcedure
    .input(z.object({
      id: z.string(),
      workspaceId: z.string()
    }))
    .query(async (opts) => {
      const own = await prisma.workspaceMembership.findUnique({
        where: {
          userId_workspaceId: {
            userId: opts.ctx.user.id,
            workspaceId: opts.input.workspaceId,
          },
        },
      })

      if (!own || own.deactivated) {
        throw new TRPCError({ message: "Unauthorized", code: "UNAUTHORIZED" })
      }

      const group = await prisma.workspaceGroup.findUnique({
        where: {
          workspaceId: opts.input.workspaceId,
          id: opts.input.id
        },
        include: {
          memberships: {
            include: {
              workspaceMembership: true
            }
          },
          channelConnections: {
            include: {
              channel: {
                include: {
                  externalConnections: true,
                },
              },
            },
          },
        }
      })

      if (own.role === "MEMBER" && !group?.memberships.find(item => item.workspaceMembership.userId == opts.ctx.session.user.id)) {
        throw new TRPCError({ message: "Unauthorized", code: "UNAUTHORIZED" })
      }

      if (!group) return null

      const availableChannels = await prisma.channel.findMany({
        where: {
          workspaceId: opts.input.workspaceId,
          ...(own.role === "MEMBER"
            ? {
                OR: [
                  { visibility: ChannelVisibility.PUBLIC },
                  { members: { some: { userId: own.id } } },
                ],
              }
            : {}),
        },
        orderBy: [{ name: "asc" }, { id: "asc" }],
        include: { externalConnections: true },
      })

      return { ...group, availableChannels }
    }),

  deleteGroup: authProcedure
    .input(z.object({
      id: z.string(),
      workspaceId: z.string()
    }))
    .mutation(async (opts) => {
      await requireManager(opts.ctx.user.id, opts.input.workspaceId)

      const group = await prisma.workspaceGroup.findUnique({
        where: {
          workspaceId: opts.input.workspaceId,
          id: opts.input.id
        },
      })

      if (!group) {
        throw new TRPCError({ message: "Group not found", code: "NOT_FOUND" })
      }

      return prisma.workspaceGroup.delete({
        where: { id: group.id },
      })
    }),

  addGroupMember: authProcedure
    .input(z.object({
      groupId: z.string(),
      workspaceId: z.string(),
      membershipId: z.string(),
    }))
    .mutation(async (opts) => {
      const own = await prisma.workspaceMembership.findUnique({
        where: {
          userId_workspaceId: {
            userId: opts.ctx.user.id,
            workspaceId: opts.input.workspaceId,
          },
        },
      })

      if (!own || own.deactivated) {
        throw new TRPCError({ message: "Unauthorized", code: "UNAUTHORIZED" })
      }

      const targetMembership = await prisma.workspaceMembership.findUnique({
        where: {
          id: opts.input.membershipId
        }
      })

      if (
        !targetMembership ||
        targetMembership.workspaceId !== opts.input.workspaceId ||
        targetMembership.deactivated
      ) {
        throw new TRPCError({ message: "Unauthorized", code: "UNAUTHORIZED" })
      }

      const group = await prisma.workspaceGroup.findUnique({
        where: { id: opts.input.groupId, workspaceId: opts.input.workspaceId },
        include: { channelConnections: true },
      })
      if (!group) {
        throw new TRPCError({ message: "Group not found", code: "NOT_FOUND" })
      }

      return prisma.$transaction(async (tx) => {
        const newMembership = await tx.workspaceGroupMembership.create({
          data: {
            workspaceGroupId: opts.input.groupId,
            workspaceMembershipId: opts.input.membershipId,
          },
        })
        if (group.channelConnections.length > 0) {
          for (const connection of group.channelConnections) {
            const existing = await tx.channelMembership.findFirst({
              where: {
                channelId: connection.channelId,
                userId: opts.input.membershipId,
              },
            })
            if (!existing) {
              await tx.channelMembership.create({
                data: {
                  channelId: connection.channelId,
                  userId: opts.input.membershipId,
                  role: connection.role,
                  groupManaged: true,
                },
              })
            }
          }
        }
        return newMembership
      })
    }),

  removeGroupMember: authProcedure
    .input(z.object({
      workspaceId: z.string(),
      groupMembershipId: z.string(),
    }))
    .mutation(async (opts) => {
      await requireManager(opts.ctx.user.id, opts.input.workspaceId)

      const targetMembership = await prisma.workspaceGroupMembership.findUnique({
        where: {
          id: opts.input.groupMembershipId,
        },
        include: {
          workspaceGroup: true,
        },
      })

      if (
        !targetMembership ||
        targetMembership.workspaceGroup.workspaceId !== opts.input.workspaceId
      ) {
        throw new TRPCError({ message: "Group membership not found", code: "NOT_FOUND" })
      }

      const connections = await prisma.groupChannelConnection.findMany({
        where: { groupId: targetMembership.workspaceGroupId },
        select: { channelId: true },
      })
      return prisma.$transaction(async (tx) => {
        const removed = await tx.workspaceGroupMembership.delete({
          where: { id: targetMembership.id },
        })
        for (const connection of connections) {
          const stillGranted = await tx.groupChannelConnection.count({
            where: {
              channelId: connection.channelId,
              group: {
                memberships: {
                  some: { workspaceMembershipId: targetMembership.workspaceMembershipId },
                },
              },
            },
          })
          if (stillGranted === 0) {
            await tx.channelMembership.deleteMany({
              where: {
                channelId: connection.channelId,
                userId: targetMembership.workspaceMembershipId,
                groupManaged: true,
              },
            })
          }
        }
        return removed
      })
    }),

  addGroupChannel: authProcedure
    .input(z.object({
      groupId: z.string(),
      channelId: z.string(),
      workspaceId: z.string(),
      role: z.enum(ChannelRole)
    }))
    .mutation(async (opts) => {
      const own = await prisma.workspaceMembership.findUnique({
        where: {
          userId_workspaceId: {
            userId: opts.ctx.user.id,
            workspaceId: opts.input.workspaceId,
          },
        },
      })

      if (!own || own.deactivated) {
        throw new TRPCError({ message: "Unauthorized", code: "UNAUTHORIZED" })
      }

      const group = await prisma.workspaceGroup.findUnique({
        where: {
          id: opts.input.groupId,
          workspaceId: opts.input.workspaceId,
        },
        include: {
          memberships: {
            where: { workspaceMembership: { deactivated: false } },
          },
        },
      })

      if (!group) {
        throw new TRPCError({ message: "Group not found", code: "NOT_FOUND" })
      }

      const channel = await prisma.channel.findUnique({
        where: {
          id: opts.input.channelId,
          workspaceId: opts.input.workspaceId,
        },
      })

      if (!channel) {
        throw new TRPCError({ message: "Channel not found", code: "NOT_FOUND" })
      }

      return prisma.$transaction(async (tx) => {
        const newConnection = await tx.groupChannelConnection.create({
          data: {
            groupId: opts.input.groupId,
            channelId: opts.input.channelId,
            role: opts.input.role
          },
        })
        if (group.memberships.length > 0) {
          for (const groupMembership of group.memberships) {
            const existing = await tx.channelMembership.findFirst({
              where: {
                channelId: opts.input.channelId,
                userId: groupMembership.workspaceMembershipId,
              },
            })
            if (!existing) {
              await tx.channelMembership.create({
                data: {
                  channelId: opts.input.channelId,
                  userId: groupMembership.workspaceMembershipId,
                  role: newConnection.role,
                  groupManaged: true,
                },
              })
            }
          }
        }
        return newConnection
      })
    }),

  removeGroupChannel: authProcedure
    .input(z.object({
      workspaceId: z.string(),
      groupChannelConnectionId: z.string(),
    }))
    .mutation(async (opts) => {
      await requireManager(opts.ctx.user.id, opts.input.workspaceId)

      const targetConnection = await prisma.groupChannelConnection.findUnique({
        where: {
          id: opts.input.groupChannelConnectionId,
        },
        include: {
          group: { include: { memberships: true } },
        },
      })

      if (
        !targetConnection ||
        targetConnection.group.workspaceId !== opts.input.workspaceId
      ) {
        throw new TRPCError({ message: "Group channel connection not found", code: "NOT_FOUND" })
      }

      return prisma.$transaction(async (tx) => {
        const removed = await tx.groupChannelConnection.delete({
          where: { id: targetConnection.id },
        })
        for (const groupMembership of targetConnection.group.memberships) {
          const stillGranted = await tx.groupChannelConnection.count({
            where: {
              channelId: targetConnection.channelId,
              group: {
                memberships: {
                  some: {
                    workspaceMembershipId: groupMembership.workspaceMembershipId,
                  },
                },
              },
            },
          })
          if (stillGranted === 0) {
            await tx.channelMembership.deleteMany({
              where: {
                channelId: targetConnection.channelId,
                userId: groupMembership.workspaceMembershipId,
                groupManaged: true,
              },
            })
          }
        }
        return removed
      })
    }),
    
  editStatusMessage: authProcedure
    .input(z.object({
      workspaceId: z.string(),
      statusMessage: z.string().nullable()
    }))
    .mutation(async (opts) => {
      const membership = await prisma.workspaceMembership.update({
        where: {
          userId_workspaceId: {
            workspaceId: opts.input.workspaceId,
            userId: opts.ctx.user.id
          }
        },
        data: {
          statusMessage: opts.input.statusMessage
        }
      })
      return membership
    })
})
