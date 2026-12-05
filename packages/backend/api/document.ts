import { z } from "zod"
import { authProcedure, t } from "../trpc"
import { prisma } from "../prisma"
import { TRPCError } from "@trpc/server"
import { LIMITS } from "../limits"

export const documentRouter = t.router({
  create: authProcedure
    .input(z.object({workspaceId: z.string(), name: z.string()}))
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
          workspaceId: workspace.id
        }
      })

      return document
    })
})
