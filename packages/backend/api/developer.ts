import { z } from "zod"
import { authProcedure, t } from "../trpc"
import { prisma } from "../prisma"
import { TRPCError } from "@trpc/server"
import { LIMITS } from "../limits"
import type { Prisma } from "../generated/prisma/client"
import { randomUUID } from "node:crypto"

export const developerRouter = t.router({
  app: t.router({
    create: authProcedure
      .input(
        z.object({
          workspaceSlug: z.string(),
          name: z.string().trim().min(1).max(LIMITS.displayName),
        })
      )
      .mutation(async (opts) => {
        const workspace = await prisma.workspace.findUnique({
          where: {
            slug: opts.input.workspaceSlug,
          },
          select: {
            id: true,
          },
        })
        if (!workspace) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Workspace not found",
          })
        }
        const membership = await prisma.workspaceMembership.findUnique({
          where: {
            userId_workspaceId: {
              userId: opts.ctx.user.id,
              workspaceId: workspace.id,
            },
          },
          select: {
            deactivated: true,
            role: true,
          },
        })
        if (
          !membership ||
          membership.deactivated ||
          membership.role == "MEMBER"
        ) {
          throw new TRPCError({
            code: "UNAUTHORIZED",
            message: "Unauthorized",
          })
        }
        return prisma.app.create({
          data: {
            name: opts.input.name,
            workspaceId: workspace.id,
            configOptions: { appHome: { enabled: true } },
          },
        })
      }),

    update: authProcedure
      .input(
        z.object({
          workspaceSlug: z.string(),
          appId: z.string(),
          name: z
            .string()
            .trim()
            .min(1)
            .max(LIMITS.displayName)
            .nullable()
            .optional(),
          icon: z.string().nullable().optional(),
          description: z.string().nullable().optional(),
          configOptions: z.record(z.string(), z.unknown()).optional(),
        })
      )
      .mutation(async (opts) => {
        const workspace = await prisma.workspace.findUnique({
          where: {
            slug: opts.input.workspaceSlug,
          },
          select: {
            id: true,
          },
        })
        if (!workspace) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Workspace not found",
          })
        }
        const membership = await prisma.workspaceMembership.findUnique({
          where: {
            userId_workspaceId: {
              userId: opts.ctx.user.id,
              workspaceId: workspace.id,
            },
          },
          select: {
            deactivated: true,
            role: true,
          },
        })
        if (
          !membership ||
          membership.deactivated ||
          membership.role == "MEMBER"
        ) {
          throw new TRPCError({
            code: "UNAUTHORIZED",
            message: "Unauthorized",
          })
        }
        const app = await prisma.app.findUnique({
          where: {
            id: opts.input.appId,
          },
        })
        if (app?.workspaceId !== workspace.id) {
          throw new TRPCError({
            code: "UNAUTHORIZED",
            message: "Unauthorized",
          })
        }
        const newApp = await prisma.$transaction(async (tx) => {
          const updatedApp = await tx.app.update({
            where: {
              id: opts.input.appId,
            },
            data: {
              name: opts.input.name ?? undefined,
              icon: opts.input.icon,
              description: opts.input.description,
              configOptions: opts.input.configOptions as
                | Prisma.InputJsonValue
                | undefined,
            },
          })

          if (opts.input.name !== undefined && opts.input.name !== null) {
            await tx.workspaceMembership.updateMany({
              where: { appId: updatedApp.id },
              data: { name: updatedApp.name },
            })
          }

          return updatedApp
        })
        return newApp
      }),

    install: authProcedure
      .input(
        z.object({
          workspaceSlug: z.string(),
          appId: z.string(),
        })
      )
      .mutation(async (opts) => {
        const workspace = await prisma.workspace.findUnique({
          where: { slug: opts.input.workspaceSlug },
          select: { id: true },
        })
        if (!workspace) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Workspace not found",
          })
        }
        const membership = await prisma.workspaceMembership.findUnique({
          where: {
            userId_workspaceId: {
              userId: opts.ctx.user.id,
              workspaceId: workspace.id,
            },
          },
          select: { deactivated: true, role: true },
        })
        if (
          !membership ||
          membership.deactivated ||
          membership.role === "MEMBER"
        ) {
          throw new TRPCError({ code: "UNAUTHORIZED", message: "Unauthorized" })
        }
        const app = await prisma.app.findUnique({
          where: { id: opts.input.appId },
          select: { id: true, workspaceId: true, name: true, icon: true },
        })
        if (app?.workspaceId !== workspace.id) {
          throw new TRPCError({ code: "UNAUTHORIZED", message: "Unauthorized" })
        }
        return prisma.workspaceMembership.upsert({
          where: {
            appId_workspaceId: { appId: app.id, workspaceId: app.workspaceId },
          },
          update: { name: app.name, profilePicture: app.icon },
          create: {
            appId: app.id,
            workspaceId: app.workspaceId,
            name: app.name,
            profilePicture: app.icon,
          },
        })
      }),

    webhooks: t.router({
      rotateSecret: authProcedure
        .input(z.object({ workspaceSlug: z.string(), appId: z.string() }))
        .mutation(async (opts) => {
          const workspace = await prisma.workspace.findUnique({
            where: { slug: opts.input.workspaceSlug },
            select: { id: true },
          })
          if (!workspace) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "Workspace not found",
            })
          }
          const membership = await prisma.workspaceMembership.findUnique({
            where: {
              userId_workspaceId: {
                userId: opts.ctx.user.id,
                workspaceId: workspace.id,
              },
            },
            select: { deactivated: true, role: true },
          })
          if (
            !membership ||
            membership.deactivated ||
            membership.role === "MEMBER"
          ) {
            throw new TRPCError({
              code: "UNAUTHORIZED",
              message: "Unauthorized",
            })
          }
          const app = await prisma.app.findUnique({
            where: { id: opts.input.appId },
            select: { workspaceId: true },
          })
          if (app?.workspaceId !== workspace.id) {
            throw new TRPCError({
              code: "UNAUTHORIZED",
              message: "Unauthorized",
            })
          }
          return prisma.app.update({
            where: { id: opts.input.appId },
            data: { webhookSecret: randomUUID() },
            select: { webhookSecret: true },
          })
        }),
      create: authProcedure
        .input(
          z.object({
            workspaceSlug: z.string(),
            appId: z.string(),
            type: z.enum([
              "app.mention",
              "app.mention.reply",
              "app.directmessage",
              "app.message.reply",
              "apphome.load",
              "apphome.action",
              "message.action",
            ]),
            url: z.string().trim().url(),
          })
        )
        .mutation(async (opts) => {
          const workspace = await prisma.workspace.findUnique({
            where: {
              slug: opts.input.workspaceSlug,
            },
            select: {
              id: true,
            },
          })
          if (!workspace) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "Workspace not found",
            })
          }
          const membership = await prisma.workspaceMembership.findUnique({
            where: {
              userId_workspaceId: {
                userId: opts.ctx.user.id,
                workspaceId: workspace.id,
              },
            },
            select: {
              deactivated: true,
              role: true,
            },
          })
          if (
            !membership ||
            membership.deactivated ||
            membership.role == "MEMBER"
          ) {
            throw new TRPCError({
              code: "UNAUTHORIZED",
              message: "Unauthorized",
            })
          }
          const app = await prisma.app.findUnique({
            where: {
              id: opts.input.appId,
            },
            select: {
              workspaceId: true,
              webhooks: true,
            },
          })
          if (app?.workspaceId !== workspace.id) {
            throw new TRPCError({
              code: "UNAUTHORIZED",
              message: "Unauthorized",
            })
          }
          if (
            app.webhooks.some(
              (webhook) =>
                typeof webhook === "object" &&
                webhook !== null &&
                "url" in webhook &&
                webhook.url === opts.input.url &&
                "type" in webhook &&
                webhook.type === opts.input.type
            )
          ) {
            throw new TRPCError({
              code: "CONFLICT",
              message: "A webhook with this URL already exists",
            })
          }
          return prisma.app.update({
            where: {
              id: opts.input.appId,
            },
            data: {
              webhooks: {
                push: { type: opts.input.type, url: opts.input.url },
              },
            },
          })
        }),

      delete: authProcedure
        .input(
          z.object({
            workspaceSlug: z.string(),
            appId: z.string(),
            url: z.string().trim().url(),
            type: z.enum([
              "app.mention",
              "app.mention.reply",
              "app.directmessage",
              "app.message.reply",
              "apphome.load",
              "apphome.action",
              "message.action",
            ]),
          })
        )
        .mutation(async (opts) => {
          const workspace = await prisma.workspace.findUnique({
            where: { slug: opts.input.workspaceSlug },
            select: { id: true },
          })
          if (!workspace) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "Workspace not found",
            })
          }
          const membership = await prisma.workspaceMembership.findUnique({
            where: {
              userId_workspaceId: {
                userId: opts.ctx.user.id,
                workspaceId: workspace.id,
              },
            },
            select: { deactivated: true, role: true },
          })
          if (
            !membership ||
            membership.deactivated ||
            membership.role === "MEMBER"
          ) {
            throw new TRPCError({
              code: "UNAUTHORIZED",
              message: "Unauthorized",
            })
          }
          const app = await prisma.app.findUnique({
            where: { id: opts.input.appId },
            select: { workspaceId: true, webhooks: true },
          })
          if (app?.workspaceId !== workspace.id) {
            throw new TRPCError({
              code: "UNAUTHORIZED",
              message: "Unauthorized",
            })
          }
          return prisma.app.update({
            where: { id: opts.input.appId },
            data: {
              webhooks: app.webhooks.filter(
                (webhook) =>
                  !(
                    typeof webhook === "object" &&
                    webhook !== null &&
                    "url" in webhook &&
                    webhook.url === opts.input.url &&
                    "type" in webhook &&
                    webhook.type === opts.input.type
                  )
              ) as Prisma.InputJsonValue[],
            },
          })
        }),
    }),

    get: authProcedure
      .input(
        z.object({
          workspaceSlug: z.string(),
          appId: z.string(),
        })
      )
      .query(async (opts) => {
        const workspace = await prisma.workspace.findUnique({
          where: {
            slug: opts.input.workspaceSlug,
          },
          select: {
            id: true,
          },
        })
        if (!workspace) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Workspace not found",
          })
        }
        const membership = await prisma.workspaceMembership.findUnique({
          where: {
            userId_workspaceId: {
              userId: opts.ctx.user.id,
              workspaceId: workspace.id,
            },
          },
          select: {
            deactivated: true,
            role: true,
          },
        })
        if (
          !membership ||
          membership.deactivated ||
          membership.role == "MEMBER"
        ) {
          throw new TRPCError({
            code: "UNAUTHORIZED",
            message: "Unauthorized",
          })
        }
        const app = await prisma.app.findUnique({
          where: {
            id: opts.input.appId,
          },
          include: {
            memberships: true,
          },
        })
        if (app?.workspaceId !== workspace.id) {
          throw new TRPCError({
            code: "UNAUTHORIZED",
            message: "Unauthorized",
          })
        }
        return app
      }),
  }),
})
