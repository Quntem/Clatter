import { z } from "zod"
import { authProcedure, t } from "../trpc"
import { prisma } from "../prisma"
import { TRPCError } from "@trpc/server"
import { LIMITS } from "../limits"
import type { Prisma } from "../generated/prisma/client"
import { randomUUID } from "node:crypto"

function dispatchAppInstalledWebhook(
  app: {
    webhooks: Prisma.JsonValue[]
    webhookSecret: string | null
  },
  membershipId: string,
  userId: string
) {
  const deliveries = app.webhooks.flatMap((webhook) => {
    if (
      typeof webhook !== "object" ||
      webhook === null ||
      Array.isArray(webhook) ||
      !("type" in webhook) ||
      webhook.type !== "app.installed" ||
      !("url" in webhook) ||
      typeof webhook.url !== "string"
    ) {
      return []
    }
    return [
      fetch(webhook.url, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-clatter-webhook-secret": app.webhookSecret ?? "",
          "x-clatter-membership-id": membershipId,
        },
        body: JSON.stringify({
          eventType: "app.installed",
          content: { userId },
        }),
      }),
    ]
  })
  void Promise.allSettled(deliveries).then((results) => {
    for (const result of results) {
      if (result.status === "rejected") {
        console.error("App installed webhook failed:", result.reason)
      } else if (!result.value.ok) {
        console.error(
          `App installed webhook failed: HTTP ${result.value.status}`
        )
      }
    }
  })
}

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
            configOptions: { appHome: { enabled: false } },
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
          public: z.boolean().optional(),
          isPublic: z.boolean().optional(),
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
              public: opts.input.public,
              isPublic: opts.input.isPublic,
              configOptions: opts.input.configOptions as
                Prisma.InputJsonValue | undefined,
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
          select: {
            id: true,
            workspaceId: true,
            name: true,
            icon: true,
            webhooks: true,
            webhookSecret: true,
          },
        })
        if (app?.workspaceId !== workspace.id) {
          throw new TRPCError({ code: "UNAUTHORIZED", message: "Unauthorized" })
        }
        const existing = await prisma.workspaceMembership.findUnique({
          where: {
            appId_workspaceId: { appId: app.id, workspaceId: app.workspaceId },
          },
          select: { deactivated: true },
        })
        const installedMembership = await prisma.workspaceMembership.upsert({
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
        if (!existing || existing.deactivated) {
          dispatchAppInstalledWebhook(
            app,
            installedMembership.id,
            opts.ctx.user.id
          )
        }
        return installedMembership
      }),

    removeInstallation: authProcedure
      .input(
        z.object({
          workspaceSlug: z.string(),
          appId: z.string(),
          targetWorkspaceId: z.string(),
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
          select: { workspaceId: true },
        })
        if (app?.workspaceId !== workspace.id) {
          throw new TRPCError({
            code: "UNAUTHORIZED",
            message: "Unauthorized",
          })
        }
        await prisma.workspaceMembership.updateMany({
          where: {
            appId: opts.input.appId,
            workspaceId: opts.input.targetWorkspaceId,
            deactivated: false,
          },
          data: { deactivated: true },
        })
      }),

    getInstallLinkInfo: authProcedure
      .input(z.object({ appId: z.string() }))
      .query(async (opts) => {
        const app = await prisma.app.findUnique({
          where: { id: opts.input.appId },
          select: {
            id: true,
            name: true,
            icon: true,
            isPublic: true,
          },
        })
        if (!app || !app.isPublic) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "This public app is unavailable",
          })
        }
        const memberships = await prisma.workspaceMembership.findMany({
          where: {
            userId: opts.ctx.user.id,
            deactivated: false,
            role: { not: "MEMBER" },
          },
          include: {
            workspace: { select: { id: true, name: true, slug: true } },
          },
        })
        if (memberships.length === 0) {
          throw new TRPCError({
            code: "UNAUTHORIZED",
            message: "Only workspace admins can use this link",
          })
        }
        const appMemberships = await prisma.workspaceMembership.findMany({
          where: {
            appId: app.id,
            workspaceId: {
              in: memberships.map((membership) => membership.workspaceId),
            },
            deactivated: false,
          },
          select: { workspaceId: true },
        })
        return {
          appName: app.name,
          appIcon: app.icon,
          workspaces: memberships.map((membership) => ({
            ...membership.workspace,
            alreadyInstalled: appMemberships.some(
              (installed) => installed.workspaceId === membership.workspaceId
            ),
          })),
        }
      }),

    installViaLink: authProcedure
      .input(z.object({ appId: z.string(), workspaceSlug: z.string() }))
      .mutation(async (opts) => {
        const app = await prisma.app.findUnique({
          where: { id: opts.input.appId },
          select: {
            id: true,
            name: true,
            icon: true,
            isPublic: true,
            webhooks: true,
            webhookSecret: true,
          },
        })
        if (!app || !app.isPublic) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "This public app is unavailable",
          })
        }
        const workspace = await prisma.workspace.findUnique({
          where: { slug: opts.input.workspaceSlug },
          select: { id: true, slug: true },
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
            message: "Only workspace admins can use this link",
          })
        }
        const existing = await prisma.workspaceMembership.findUnique({
          where: {
            appId_workspaceId: { appId: app.id, workspaceId: workspace.id },
          },
          select: { deactivated: true },
        })
        const installedMembership = await prisma.workspaceMembership.upsert({
          where: {
            appId_workspaceId: {
              appId: app.id,
              workspaceId: workspace.id,
            },
          },
          update: {
            name: app.name,
            profilePicture: app.icon,
            deactivated: false,
          },
          create: {
            appId: app.id,
            workspaceId: workspace.id,
            name: app.name,
            profilePicture: app.icon,
          },
        })
        if (!existing || existing.deactivated) {
          dispatchAppInstalledWebhook(
            app,
            installedMembership.id,
            opts.ctx.user.id
          )
        }
        return { slug: workspace.slug }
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
              "app.installed",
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
              "app.installed",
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
            memberships: {
              include: {
                workspace: {
                  select: { id: true, name: true, slug: true },
                },
              },
            },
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
