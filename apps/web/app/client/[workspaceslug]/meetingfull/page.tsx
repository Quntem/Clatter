"use client"
import { CreateChannelDialog } from "@/createChannelDialog"
import { trpc } from "@/lib/trpc"
import { Button } from "@workspace/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@workspace/ui/components/item"
import { Separator } from "@workspace/ui/components/separator"
import {
    CameraIcon,
    CameraOffIcon,
  FileIcon,
  HandshakeIcon,
  HashIcon,
  LockIcon,
  MicIcon,
  MicOffIcon,
  MoreVerticalIcon,
  PhoneOffIcon,
  PlusIcon,
  ScreenShareIcon,
  ScreenShareOffIcon,
  UserIcon,
  VideoIcon,
} from "lucide-react"
import { use, useState } from "react"
import { useMembership, useReadyNavigation, useWorkspace } from "@/lib/queries"
import { usePageTitle } from "@/lib/pageTitle"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import { CreateDocumentDialog } from "@/createDocumentDialog"
import { useRouter } from "next/navigation"
import { GridLayout, TrackLoop, useConnectionState, useRoomContext, useRoomInfo, useTrackRefContext, useTracks, useTrackToggle, VideoTrack } from "@livekit/components-react"
import { Track } from "livekit-client"

export default function ({
  params,
}: {
  params: Promise<{ workspaceslug: string }>
}) {
  const { workspaceslug } = use(params)
  const workspace = useWorkspace(workspaceslug)
  usePageTitle("Documents", workspace.data?.name)
  const isMobile = useIsMobile()
  const router = useRouter()
  return (
    <div className="flex h-full w-full flex-col">
        <MeetingPanel workspaceslug={workspaceslug} />
    </div>
  )
}

function MeetingPanel({ workspaceslug }: { workspaceslug: string }) {
  const lkroom = useRoomContext()
  const connectionState = useConnectionState(lkroom)
  const router = useRouter()
  const tracks = useTracks([
    { source: Track.Source.Camera, withPlaceholder: true },
    { source: Track.Source.ScreenShare, withPlaceholder: false },
  ])
  const micToggle = useTrackToggle({
    source: Track.Source.Microphone,
  })
  const cameraToggle = useTrackToggle({
    source: Track.Source.Camera,
  })
  const screenshareToggle = useTrackToggle({
    source: Track.Source.ScreenShare,
  })
  return (
    <>
        <div className="flex h-12.5 w-full flex-row items-center border-b px-2 shrink-0">
            <Button variant={"ghost"}>
                <VideoIcon />
                Meeting
            </Button>
            <div className="flex-1" />
            <div className="flex flex-row items-center gap-1">
                <Button
                    variant={micToggle.enabled ? "default" : "ghost"}
                    size="icon"
                    onClick={() => micToggle.toggle()}
                >
                    {micToggle.enabled ? <MicIcon /> : <MicOffIcon />}
                </Button>
                <Button
                    variant={cameraToggle.enabled ? "default" : "ghost"}
                    size="icon"
                    onClick={() => cameraToggle.toggle()}
                >
                    {cameraToggle.enabled ? <CameraIcon /> : <CameraOffIcon />}
                </Button>
                <Button
                    variant={screenshareToggle.enabled ? "default" : "ghost"}
                    size="icon"
                    onClick={() => screenshareToggle.toggle()}
                >
                    {screenshareToggle.enabled ? (
                        <ScreenShareOffIcon />
                    ) : (
                        <ScreenShareIcon />
                    )}
                </Button>
                <Button
                    variant={"destructive"}
                    onClick={() => {
                        lkroom.disconnect().then(() => {
                           router.push("/client/" + workspaceslug + "/channel/" + lkroom.name.replaceAll("clatter_meeting_channel_", "")) 
                        })
                    }}
                >
                    <PhoneOffIcon />Leave
                </Button>
            </div>
        </div>
        <div className="box-border w-full h-full">
            <div className="flex flex-row items-center justify-center gap-4 h-full p-4">
                <GridLayout tracks={tracks} className="h-full gap-4! p-4">
                    <ParticipentCard workspaceslug={workspaceslug} />
                </GridLayout>
            </div>
        </div>
    </>
  )
}

function ParticipentCard({ workspaceslug }: { workspaceslug: string }) {
  const workspace = trpc.workspace.get.useQuery({ slug: workspaceslug })
  const track = useTrackRefContext()
  const member = workspace.data?.memberships.find(
    (user) => user.id == track.participant.identity
  )
  return (
    <div
      className={`relative flex flex-row items-center justify-center overflow-hidden rounded-md border h-full ${track.publication?.isMuted || !track.publication ? "bg-muted" : "bg-black"}`}
    >
      {!(track.publication?.isMuted || !track.publication) ? (
        <VideoTrack
        //   style={{
        //     maxHeight: 195,
        //   }}
        />
      ) : (
        <div className="mt-0.5 flex h-10 w-10 flex-col items-center justify-center overflow-hidden rounded-md border bg-muted">
          {member?.profilePicture ? (
            <img src={member.profilePicture} alt={member.name} />
          ) : (
            <UserIcon size={20} />
          )}
        </div>
      )}
      <div className="absolute bottom-2 left-2 rounded-md border bg-muted px-2 py-0.5">
        {member?.name}
        {track.source == Track.Source.ScreenShare && "'s screen"}
      </div>
    </div>
  )
}