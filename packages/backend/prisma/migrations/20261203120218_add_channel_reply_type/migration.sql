-- CreateEnum
CREATE TYPE "ReplyType" AS ENUM ('THREAD', 'DIRECT');

-- AlterTable
ALTER TABLE "Channel" ADD COLUMN     "replyType" "ReplyType" NOT NULL DEFAULT 'THREAD';
