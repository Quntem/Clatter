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

      const document = await prisma.document.findUnique({
        where: {
          id: opts.input.documentId,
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

      const document = await prisma.document.update({
        where: {
          id: opts.input.documentId,
        },
        data: {
          name: opts.input.name,
          content: opts.input.content as Prisma.InputJsonValue | undefined,
          channelId: opts.input.channelId,
        },
      })

      return document
    }),
})
