import { z } from "zod";
import { authProcedure, t } from "../trpc";
import { prisma } from "../prisma";
import { TRPCError } from "@trpc/server";
import { LIMITS } from "../limits";

export const developerRouter = t.router({
    app: t.router({
        create: authProcedure
            .input(z.object({ workspaceSlug: z.string(), name: z.string().trim().min(1).max(LIMITS.displayName) }))
            .mutation(async ({ ctx, input }) => {
                const workspace = await prisma.workspace.findUnique({
                    where: { slug: input.workspaceSlug },
                    select: { id: true },
                })
                if (!workspace) {
                    throw new TRPCError({ code: "NOT_FOUND", message: "Workspace not found" })
                }
                const membership = await prisma.workspaceMembership.findUnique({
                    where: { userId_workspaceId: { userId: ctx.user.id, workspaceId: workspace.id } },
                    select: { deactivated: true },
                })
                if (!membership || membership.deactivated) {
                    throw new TRPCError({ code: "UNAUTHORIZED", message: "Unauthorized" })
                }
                return prisma.app.create({
                    data: { name: input.name, workspaceId: workspace.id },
                })
            }),
    })
})
