import { z } from "zod"
import { authProcedure, t } from "../trpc"
import { prisma } from "../prisma"
import { TRPCError } from "@trpc/server"
import { LIMITS } from "../limits"
import { DocumentVisibility, type Prisma } from "../generated/prisma/client"

export const documentRouter = t.router({
  create: authProcedure
    .input(
      z.object({
        workspaceId: z.string(),
        name: z.string(),
        visibility: z.enum(DocumentVisibility).default("PUBLIC"),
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

      const document = await prisma.document.create({
        data: {
          name: opts.input.name,
          createdById: membership.id,
          content: {},
          lastModifiedById: membership.id,
          workspaceId: workspace.id,
          visibility: opts.input.visibility,
        },
        include: {
          accesses: {
            include: {
              user: true,
            },
          },
        },
      })

      if (opts.input.visibility == "PRIVATE") {
        const newMembership = await prisma.documentAccess.create({
          data: {
            documentId: document.id,
            userId: membership.id,
          },
          include: {
            user: true,
          },
        })
        document.accesses.push(newMembership)
      }

      return document
    }),

  get: authProcedure
    .input(z.object({ workspaceId: z.string(), documentId: z.string() }))
    .query(async (opts) => {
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

      const document = await prisma.document.findFirst({
        where: {
          id: opts.input.documentId,
          workspaceId: workspace.id,
        },
        include: {
          channel: true,
          accesses: {
            include: {
              user: true,
            },
          },
        },
      })

      if (
        document?.visibility != "PUBLIC" &&
        !document?.accesses.find((ac) => ac.userId == membership.id)
      ) {
        throw new TRPCError({
          message: "Unauthorized",
          code: "UNAUTHORIZED",
        })
      }

      return document
    }),

  delete: authProcedure
    .input(z.object({ workspaceId: z.string(), documentId: z.string() }))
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

      const document = await prisma.document.findUnique({
        where: {
          id: opts.input.documentId,
          workspaceId: workspace.id,
        },
        include: {
          channel: true,
        },
      })

      if (document?.createdById !== membership.id) {
        throw new TRPCError({
          message: "Unauthorized",
          code: "UNAUTHORIZED",
        })
      }

      await prisma.document.delete({
        where: {
          id: opts.input.documentId,
          workspaceId: workspace.id,
        },
        include: {
          channel: true,
        },
      })

      return document
    }),

  update: authProcedure
    .input(
      z.object({
        workspaceId: z.string(),
        documentId: z.string(),
        name: z.string().optional(),
        content: z.array(z.unknown()).optional(),
        channelId: z.string().nullable().optional(),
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

      const document = await prisma.document.findFirst({
        where: { id: opts.input.documentId, workspaceId: workspace.id },
        include: {
          accesses: true,
        },
      })

      if (
        document?.visibility != "PUBLIC" &&
        !document?.accesses.find((ac) => ac.userId == membership.id)
      ) {
        throw new TRPCError({
          message: "Unauthorized",
          code: "UNAUTHORIZED",
        })
      }

      if (!document) {
        throw new TRPCError({
          message: "Document not found",
          code: "NOT_FOUND",
        })
      }

      if (opts.input.channelId) {
        const channel = await prisma.channel.findFirst({
          where: { id: opts.input.channelId, workspaceId: workspace.id },
          include: { members: true },
        })
        if (!channel) {
          throw new TRPCError({
            message: "Channel not found",
            code: "NOT_FOUND",
          })
        }
        if (
          channel.visibility !== "PUBLIC" &&
          !channel.members.some((member) => member.userId === membership.id)
        ) {
          throw new TRPCError({
            message: "You are not a member of this private channel",
            code: "FORBIDDEN",
          })
        }
      }

      const updatedDocument = await prisma.document.update({
        where: { id: document.id },
        data: {
          name: opts.input.name,
          content: opts.input.content as Prisma.InputJsonValue | undefined,
          channelId: opts.input.channelId,
        },
      })

      return updatedDocument
    }),

  addAccess: authProcedure
    .input(
      z.object({
        workspaceId: z.string(),
        documentId: z.string(),
        userId: z.string(),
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

      const targetMembership = await prisma.workspaceMembership.findUnique({
        where: {
          id: opts.input.userId,
        },
      })

      if (!targetMembership) {
        throw new TRPCError({
          message: "Target user not found",
          code: "NOT_FOUND",
        })
      }

      if (targetMembership?.workspaceId !== opts.input.workspaceId) {
        throw new TRPCError({
          message: "Target user not in workspace",
          code: "UNAUTHORIZED",
        })
      }

      const document = await prisma.document.findFirst({
        where: {
          id: opts.input.documentId,
          workspaceId: workspace.id,
        },
        include: {
          accesses: {
            include: {
              user: true,
            },
          },
        },
      })

      const memberAccess = document?.accesses.find(
        (member) => member.userId === membership.id
      )

      if (document?.workspaceId !== opts.input.workspaceId) {
        throw new TRPCError({
          message: "Document not in workspace",
          code: "UNAUTHORIZED",
        })
      }

      if (!document) {
        throw new TRPCError({
          message: "Document not found",
          code: "NOT_FOUND",
        })
      }

      if (document.visibility == "PUBLIC") {
        throw new TRPCError({
          message: "Document already public",
          code: "CONFLICT",
        })
      }

      if (!memberAccess) {
        throw new TRPCError({
          message: "Unauthorized",
          code: "UNAUTHORIZED",
        })
      }

      const newAccess = await prisma.documentAccess.create({
        data: {
          documentId: opts.input.documentId,
          userId: opts.input.userId,
        },
      })

      return newAccess
    }),

  removeAccess: authProcedure
    .input(
      z.object({
        workspaceId: z.string(),
        membershipId: z.string(),
        documentId: z.string(),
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

      const document = await prisma.document.findFirst({
        where: {
          id: opts.input.documentId,
          workspaceId: workspace.id,
        },
        include: {
          accesses: {
            include: {
              user: true,
            },
          },
        },
      })

      if (!document) {
        throw new TRPCError({
          message: "Document not found",
          code: "NOT_FOUND",
        })
      }

      const memberAccess = document?.accesses.find(
        (member) => member.userId === membership.id
      )

      if (document?.workspaceId !== opts.input.workspaceId) {
        throw new TRPCError({
          message: "Document not in workspace",
          code: "UNAUTHORIZED",
        })
      }

      if (!memberAccess) {
        throw new TRPCError({
          message: "Unauthorized",
          code: "UNAUTHORIZED",
        })
      }

      const targetAccess = await prisma.documentAccess.findUnique({
        where: {
          id: opts.input.membershipId,
          documentId: opts.input.documentId,
        },
      })

      if (!targetAccess) {
        throw new TRPCError({
          message: "Access not found",
          code: "NOT_FOUND",
        })
      }

      const removeAccess = await prisma.documentAccess.delete({
        where: {
          id: opts.input.membershipId,
        },
      })

      return removeAccess
    }),
})
