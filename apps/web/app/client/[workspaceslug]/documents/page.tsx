"use client"
import { CreateChannelDialog } from "@/createChannelDialog"
import { trpc } from "@/lib/trpc"
import { Button } from "@workspace/ui/components/button"
import {
  DropdownMenuItem,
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
  ExternalLinkIcon,
  FileIcon,
  HandshakeIcon,
  HashIcon,
  LockIcon,
  MoreVerticalIcon,
  PlusIcon,
} from "lucide-react"
import { use, useState } from "react"
import { useMembership, useReadyNavigation, useWorkspace } from "@/lib/queries"
import { usePageTitle } from "@/lib/pageTitle"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import { CreateDocumentDialog } from "@/createDocumentDialog"
import { useRouter } from "next/navigation"

export default function ({
  params,
}: {
  params: Promise<{ workspaceslug: string }>
}) {
  const { workspaceslug } = use(params)
  const workspace = useWorkspace(workspaceslug)
  usePageTitle("Documents", workspace.data?.name)
  const [createDocumentDialogOpen, setCreateDocumentDialogOpen] =
    useState(false)
  const membership = useMembership(workspace.data?.id)
  const nav = useReadyNavigation()
  const isMobile = useIsMobile()
  const createWorkspace = trpc.channel.createOrGetDirectMessage.useMutation()
  const deactivate = trpc.workspace.modifyUserActivation.useMutation({
    onSuccess: () => {
      workspace.refetch()
    },
  })
  const router = useRouter()
  const openDocumentWindow = (documentId: string) => {
    const url = new URL(
      `/client/${workspaceslug}/document/${documentId}`,
      window.location.origin
    )
    url.searchParams.set("standalone", "1")
    window.open(url.toString(), "_blank", "popup,width=1200,height=850")
  }
  return (
    <div className="flex h-full w-full flex-col">
      <div className="flex h-12.5 w-full flex-row items-center border-b px-2">
        <Button variant={"ghost"}>
          <FileIcon />
          Documents
        </Button>
        {/* <p className="text-sm text-muted-foreground ml-2">Channel Description</p> */}
        <div className="flex-1" />
        {/* <Button variant={"ghost"} size="icon">
                <SearchIcon />
            </Button>
            <Button variant={"ghost"} size="icon">
                <MoreVerticalIcon />
            </Button> */}
        <Button
          variant={"ghost"}
          size="icon"
          onClick={() => {
            setCreateDocumentDialogOpen(true)
          }}
        >
          <PlusIcon />
        </Button>
        <CreateDocumentDialog
          open={createDocumentDialogOpen}
          setOpen={setCreateDocumentDialogOpen}
          workspace={workspace}
        />
      </div>
      <div className="flex flex-1 flex-col gap-4 p-4">
        <div className={"mx-auto w-full " + (!isMobile && "max-w-[70%]")}>
          <div className="pt-2 pb-2 text-lg">Documents</div>
          <ItemGroup className="gap-0 overflow-hidden rounded-xl! border">
            {workspace.data?.documents
              // .filter((item) => item.visibility !== "DIRECT")
              .map((item, index) => {
                return (
                  <div key={index}>
                    {index !== 0 && <Separator />}
                    <Item
                      className="flex rounded-none py-1 hover:bg-foreground/5"
                      onClick={() =>
                        router.push(
                          "/client/" + workspaceslug + "/document/" + item.id
                        )
                      }
                    >
                      <ItemMedia variant={"icon"} className="pt-1.5">
                        {item.visibility == "PUBLIC" ? (
                          <FileIcon />
                        ) : (
                          <LockIcon />
                        )}
                      </ItemMedia>
                      <ItemContent className="flex flex-row">
                        <ItemTitle>{item.name}</ItemTitle>
                        <ItemDescription></ItemDescription>
                      </ItemContent>
                      <ItemActions onClick={(ev) => ev.stopPropagation()}>
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            render={
                              <Button size="icon" variant={"ghost"}>
                                <MoreVerticalIcon />
                              </Button>
                            }
                          />
                          <DropdownMenuContent className="w-auto">
                            {!isMobile && (
                              <DropdownMenuItem
                                onClick={() =>
                                  openDocumentWindow(item.id)
                                }
                              >
                                <ExternalLinkIcon />
                                Open in new window
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </ItemActions>
                    </Item>
                  </div>
                )
              })}
          </ItemGroup>
        </div>
      </div>
    </div>
  )
}
