import { z } from "zod"
import { authProcedure, t } from "../trpc"
import { prisma } from "../prisma"
import { TRPCError } from "@trpc/server"
import { LIMITS } from "../limits"
import type { Prisma } from "../generated/prisma/client"

export const documentRouter = t.router({
  create: authProcedure
    .input(z.object({ workspaceId: z.string(), name: z.string() }))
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
        (member) => member.userId === opts.ctx.user.id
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
        },
      })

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
        (member) => member.userId === opts.ctx.user.id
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
        },
      })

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
        (member) => member.userId === opts.ctx.user.id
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
        (member) => member.userId === opts.ctx.user.id
      )

      if (!membership) {
        throw new TRPCError({
          message: "Unauthorized",
          code: "UNAUTHORIZED",
        })
      }

      const document = await prisma.document.findFirst({
        where: { id: opts.input.documentId, workspaceId: workspace.id },
      })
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
})
