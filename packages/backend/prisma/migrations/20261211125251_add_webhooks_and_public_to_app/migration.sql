-- AlterTable
ALTER TABLE "App" ADD COLUMN     "public" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "webhooks" JSONB[];
