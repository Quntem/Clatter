-- CreateTable
CREATE TABLE "GroupChannelConnection" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "channelId" TEXT NOT NULL,
    "role" "ChannelRole" NOT NULL DEFAULT 'MEMBER',

    CONSTRAINT "GroupChannelConnection_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "GroupChannelConnection_groupId_channelId_key" ON "GroupChannelConnection"("groupId", "channelId");

-- AddForeignKey
ALTER TABLE "GroupChannelConnection" ADD CONSTRAINT "GroupChannelConnection_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "WorkspaceGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GroupChannelConnection" ADD CONSTRAINT "GroupChannelConnection_channelId_fkey" FOREIGN KEY ("channelId") REFERENCES "Channel"("id") ON DELETE CASCADE ON UPDATE CASCADE;
