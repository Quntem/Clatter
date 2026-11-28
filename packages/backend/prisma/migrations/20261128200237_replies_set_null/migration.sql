-- DropForeignKey
ALTER TABLE "Message" DROP CONSTRAINT "Message_inReplyToId_fkey";

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_inReplyToId_fkey" FOREIGN KEY ("inReplyToId") REFERENCES "Message"("id") ON DELETE SET NULL ON UPDATE CASCADE;
