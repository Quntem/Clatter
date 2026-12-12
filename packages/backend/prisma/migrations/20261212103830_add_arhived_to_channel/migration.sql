-- AlterTable
ALTER TABLE "Channel" ADD COLUMN     "archived" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "description" TEXT;
