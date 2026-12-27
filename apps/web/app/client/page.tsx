"use client"
import { usePageTitle } from "@/lib/pageTitle"
import { trpc } from "@/lib/trpc"
import { Empty, EmptyContent, EmptyDescription, EmptyMedia, EmptyTitle } from "@workspace/ui/components/empty"
import { Item, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from "@workspace/ui/components/item"
import { Separator } from "@workspace/ui/components/separator"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import { Building2Icon } from "lucide-react"
import { useRouter } from "next/navigation"

export default function () {
  const isMobile = useIsMobile()
  const workspaces = trpc.workspace.list.useQuery()
  const router = useRouter()
  usePageTitle()
  if (isMobile) {
    return <div className="p-4 flex flex-col gap-4 w-full">
      <div className="text-lg">Select a workspace</div>
      <ItemGroup className="gap-0 rounded-lg border-1 overflow-hidden">
        {workspaces.data?.map((item, index) => {
          return <div>
            {index !== 0 && <Separator />}
            <Item className="hover:bg-foreground/10 rounded-none!" onClick={() => {
              router.push("/client/" + item.workspace.slug)
            }}>
              <ItemMedia variant={"icon"}>
                <Building2Icon />
              </ItemMedia>
              <ItemTitle>{item.workspace.name}</ItemTitle>
            </Item>
          </div>
        })}
      </ItemGroup>
    </div>
  }
  return <Empty className="w-full h-full gap-2">
    <EmptyMedia>
      <img src="/home/icon/regular_64x64.png" className="h-[32px] w-[32px] " />
    </EmptyMedia>
    <EmptyContent className="gap-1">
      <EmptyTitle className="text-xl">
        Welcome To Clatter
      </EmptyTitle>
      <EmptyDescription>Select or create a workspace from the sidebar</EmptyDescription>
    </EmptyContent>
  </Empty>
}
