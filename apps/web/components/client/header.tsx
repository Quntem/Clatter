import {
  Bug,
  Check,
  CodeIcon,
  InfoIcon,
  Layers3Icon,
  LogOutIcon,
  MessageSquareIcon,
  MonitorIcon,
  MoonIcon,
  Palette,
  Plus,
  ScrollText,
  SearchIcon,
  SettingsIcon,
  SidebarIcon,
  SunIcon,
  User,
  UserIcon,
  XIcon,
} from "lucide-react"
import { Avatar, AvatarFallback } from "@workspace/ui/components/avatar"
import { useAuthContext } from "@/lib/auth"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"
import { Button } from "@workspace/ui/components/button"
import {
  Menubar,
  MenubarCheckboxItem,
  MenubarContent,
  MenubarGroup,
  MenubarItem,
  MenubarMenu,
  MenubarRadioGroup,
  MenubarRadioItem,
  MenubarSub,
  MenubarSubContent,
  MenubarSubTrigger,
  MenubarTrigger,
} from "@workspace/ui/components/menubar"
import { trpc } from "@/lib/trpc"
import { usePathname, useRouter } from "next/navigation"
import { useTheme } from "next-themes"
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@workspace/ui/components/command"
import { useEffect, useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog"
import {
  setWorkspaceTheme,
  useWorkspaceTheme,
  WorkspaceTheme,
} from "@/lib/workspaceTheme"
import { useReadyNavigation } from "@/lib/queries"
import { signOutDevAccount } from "@/lib/devAuth"
import { setDebugEnabled, useDebugEnabled } from "@/lib/debug"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import { useSidebar } from "@workspace/ui/components/sidebar"
import {
  removeAccount,
  startAddAccount,
  switchAccount,
  useAccountStore,
} from "@/lib/accounts"

export function ClientHeader() {
  const theme = useTheme()
  const debugEnabled = useDebugEnabled()
  const auth = useAuthContext()
  const saved = useAccountStore()
  const workspaces = trpc.workspace.list.useQuery()
  const router = useRouter()
  const pathname = usePathname()
  const nav = useReadyNavigation()
  const [commandDialogOpen, setCommandDialogOpen] = useState(false)
  const [searchValue, setSearchValue] = useState("")
  const [aboutDialogOpen, setAboutDialogOpen] = useState(false)
  useEffect(() => {
    const openSearch = (event: Event) => {
      const { query } = (event as CustomEvent<{ query: string }>).detail
      setSearchValue(query)
      setCommandDialogOpen(true)
    }
    window.addEventListener("clatter:open-search", openSearch)
    return () => window.removeEventListener("clatter:open-search", openSearch)
  }, [])
  const workspaceSlug =
    pathname.startsWith("/client/") && pathname !== "/client/changelog"
      ? pathname.split("/")[2]
      : undefined
  const currentSlug = workspaceSlug
  const changelogPath = workspaceSlug
    ? `/client/${workspaceSlug}/changelog`
    : "/client/changelog"
  const workspaceTheme = useWorkspaceTheme(currentSlug)
  const search = trpc.workspace.search.useQuery(
    { slug: workspaceSlug ?? "", query: searchValue.trim() },
    {
      enabled:
        commandDialogOpen && !!workspaceSlug && searchValue.trim().length > 0,
    }
  )
  const isDevAccount = !!auth.authState?.data?.sessionId?.startsWith("dev:")
  const isMobile = useIsMobile()
  const { setOpenMobile } = useSidebar()
  return (
    <header className="relative flex h-10 w-full flex-row items-center border-b bg-muted">
      {/* <Button variant={"ghost"}>
            <p className="font-bold">Clatter</p> Web App
        </Button> */}
      <AboutClatterDialog open={aboutDialogOpen} setOpen={setAboutDialogOpen} />
      {isMobile && (
        <Button
          variant={"ghost"}
          size={"icon"}
          className={"ml-1"}
          onClick={() => setOpenMobile(true)}
        >
          <SidebarIcon />
          {/* <Kbd>⌘K</Kbd> */}
        </Button>
      )}
      {!isMobile && (
        <Menubar className={"ml-2 border-none"}>
          <MenubarMenu>
            <MenubarTrigger>File</MenubarTrigger>
            <MenubarContent>
              <MenubarGroup>
                <MenubarItem onClick={() => window.close()}>
                  <XIcon />
                  Quit
                </MenubarItem>
                <MenubarItem onClick={() => setAboutDialogOpen(true)}>
                  <InfoIcon />
                  About
                </MenubarItem>
              </MenubarGroup>
            </MenubarContent>
          </MenubarMenu>
          <MenubarMenu>
            <MenubarTrigger>Workspaces</MenubarTrigger>
            <MenubarContent>
              <MenubarGroup>
                {!workspaces.data?.length && (
                  <MenubarItem disabled>
                    {workspaces.isLoading
                      ? "Loading..."
                      : "You're not in any workspaces"}
                  </MenubarItem>
                )}
                {workspaces.data?.map((item) => {
                  return (
                    <MenubarCheckboxItem
                      key={item.id}
                      checked={
                        pathname === "/client/" + item.workspace.slug ||
                        pathname.startsWith(
                          "/client/" + item.workspace.slug + "/"
                        )
                      }
                      onClick={() => {
                        nav.toWorkspace(item.workspace.slug)
                      }}
                    >
                      {item.workspace.name}
                    </MenubarCheckboxItem>
                  )
                })}
              </MenubarGroup>
            </MenubarContent>
          </MenubarMenu>
          <MenubarMenu>
            <MenubarTrigger>View</MenubarTrigger>
            <MenubarContent>
              <MenubarGroup>
                <MenubarSub>
                  <MenubarSubTrigger>
                    {theme.theme == "light" && <SunIcon />}
                    {theme.theme == "dark" && <MoonIcon />}
                    {theme.theme == "system" && <MonitorIcon />}
                    Theme
                  </MenubarSubTrigger>
                  <MenubarSubContent>
                    <MenubarRadioGroup
                      value={theme.theme}
                      onValueChange={theme.setTheme}
                    >
                      <MenubarRadioItem value={"light"}>
                        <SunIcon /> Light
                      </MenubarRadioItem>
                      <MenubarRadioItem value={"dark"}>
                        <MoonIcon /> Dark
                      </MenubarRadioItem>
                      <MenubarRadioItem value={"system"}>
                        <MonitorIcon /> System
                      </MenubarRadioItem>
                    </MenubarRadioGroup>
                  </MenubarSubContent>
                </MenubarSub>
                {currentSlug && (
                  <MenubarSub>
                    <MenubarSubTrigger>
                      <Palette /> Palette
                    </MenubarSubTrigger>
                    <MenubarSubContent>
                      <MenubarRadioGroup
                        value={workspaceTheme}
                        onValueChange={(value) => {
                          setWorkspaceTheme(
                            currentSlug,
                            value as WorkspaceTheme
                          )
                          window.location.reload()
                        }}
                      >
                        <MenubarRadioItem value="default">
                          Default
                        </MenubarRadioItem>
                        <MenubarRadioItem value="blue">Blue</MenubarRadioItem>
                        <MenubarRadioItem value="blossom">
                          Blossom
                        </MenubarRadioItem>
                      </MenubarRadioGroup>
                    </MenubarSubContent>
                  </MenubarSub>
                )}
                <MenubarCheckboxItem
                  checked={debugEnabled}
                  onCheckedChange={(checked) => setDebugEnabled(checked)}
                >
                  <Bug size={16} />
                  Debug
                </MenubarCheckboxItem>
              </MenubarGroup>
            </MenubarContent>
          </MenubarMenu>
        </Menubar>
      )}
      {/* <InputGroup className="bg-white max-w-[600px] absolute left-[50%] -translate-x-[50%] max-h-[28px]">
            <InputGroupAddon>
                <SearchIcon />
            </InputGroupAddon>
            <InputGroupInput placeholder="Search Workspace" />
        </InputGroup> */}
      {!isMobile && (
        <Button
          variant={"outline"}
          className={`absolute left-[50%] max-h-7 w-150 translate-x-[-50%] bg-white`}
          onClick={() => setCommandDialogOpen(true)}
        >
          <SearchIcon />
          Search Workspace
          {/* <Kbd>⌘K</Kbd> */}
        </Button>
      )}
      <CommandDialog
        open={commandDialogOpen}
        onOpenChange={(open) => {
          setCommandDialogOpen(open)
          if (!open) setSearchValue("")
        }}
        className="top-2 min-w-150"
      >
        <Command>
          <CommandInput
            value={searchValue}
            onValueChange={setSearchValue}
            placeholder={
              workspaceSlug
                ? "Search messages, channels, and people..."
                : "Search workspaces..."
            }
          />
          <CommandList>
            {searchValue.trim() ? (
              <>
                {search.isLoading && <CommandEmpty>Searching...</CommandEmpty>}
                {!search.isLoading &&
                  !search.data?.channels.length &&
                  !search.data?.users.length &&
                  !search.data?.messages.length && (
                    <CommandEmpty>No results found.</CommandEmpty>
                  )}
                {!!search.data?.messages.length && (
                  <CommandGroup heading="Messages">
                    {search.data.messages.map((message) => (
                      <CommandItem
                        key={message.id}
                        value={`${searchValue} message ${message.preview} ${message.channelName} ${message.senderName}`}
                        onSelect={() => {
                          setCommandDialogOpen(false)
                          router.push(
                            `/client/${workspaceSlug}/channel/${message.channelId}`
                          )
                        }}
                      >
                        <MessageSquareIcon />
                        <span className="truncate">
                          {message.preview || "Message"}
                        </span>
                        <span className="ml-auto text-muted-foreground">
                          #{message.channelName}
                        </span>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                )}
                {!!search.data?.channels.length && (
                  <CommandGroup heading="Channels">
                    {search.data.channels.map((channel) => (
                      <CommandItem
                        key={channel.id}
                        value={`${searchValue} channel ${channel.name}`}
                        onSelect={() => {
                          setCommandDialogOpen(false)
                          router.push(
                            `/client/${workspaceSlug}/channel/${channel.id}`
                          )
                        }}
                      >
                        <Layers3Icon />#{channel.name}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                )}
                {!!search.data?.users.length && (
                  <CommandGroup heading="People">
                    {search.data.users.map((user) => (
                      <CommandItem
                        key={user.id}
                        value={`${searchValue} person ${user.name}`}
                        onSelect={() => {
                          setCommandDialogOpen(false)
                          router.push(`/client/${workspaceSlug}/directory`)
                        }}
                      >
                        <UserIcon />
                        {user.name}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                )}
              </>
            ) : (
              <CommandGroup
                heading={workspaceSlug ? "Workspaces" : "Workspaces"}
              >
                {workspaces.data?.map((item) => (
                  <CommandItem
                    key={item.id}
                    onSelect={() => {
                      setCommandDialogOpen(false)
                      nav.toWorkspace(item.workspace.slug)
                    }}
                  >
                    <Layers3Icon />
                    {item.workspace.name}
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </CommandDialog>
      <div className="flex-1" />
      {!isMobile ? (
        <Button
          variant={"ghost"}
          size={"sm"}
          className={
            "mr-2 " + (pathname === changelogPath ? "bg-foreground/10" : "")
          }
          onClick={() => router.push(changelogPath)}
        >
          <ScrollText />
          Changelog
        </Button>
      ) : (
        <Button
          variant={"ghost"}
          size={"icon"}
          className={pathname === changelogPath ? "bg-foreground/10" : ""}
          onClick={() => router.push(changelogPath)}
        >
          <ScrollText />
        </Button>
      )}
      {isMobile && (
        <Button
          variant={"ghost"}
          size={"icon"}
          className={"mr-2"}
          onClick={() => setCommandDialogOpen(true)}
        >
          <SearchIcon />
          {/* <Kbd>⌘K</Kbd> */}
        </Button>
      )}
      <DropdownMenu>
        <Tooltip>
          <TooltipTrigger
            render={
              <DropdownMenuTrigger
                nativeButton={false}
                render={
                  <Avatar size={"default"} className="mr-2 size-7">
                    <AvatarFallback className="bg-white dark:bg-black">
                      {(auth.authState?.data?.user.name || "")[0]}
                    </AvatarFallback>
                  </Avatar>
                }
              />
            }
          />
          <TooltipContent>
            {auth.authState?.data?.user.name} (
            {isDevAccount ? "Test Account" : "Quntem Account"})
          </TooltipContent>
        </Tooltip>
        <DropdownMenuContent>
          {!isDevAccount &&
            saved.accounts.map((account) => {
              const current =
                account.sessionId === auth.authState?.data?.sessionId
              return (
                <DropdownMenuItem
                  key={account.user.id}
                  disabled={current}
                  onClick={() => switchAccount(account.user.id)}
                >
                  {current ? <Check /> : <User />}
                  {account.user.name || account.user.email || "Account"}
                </DropdownMenuItem>
              )
            })}
          {!isDevAccount && (
            <DropdownMenuItem
              onClick={() => {
                try {
                  startAddAccount(
                    window.location.pathname + window.location.search
                  )
                } catch (err) {
                  console.warn("couldn't start add account flow", err)
                }
              }}
            >
              <Plus />
              Add account
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            variant="destructive"
            onClick={() => {
              if (isDevAccount) {
                signOutDevAccount()
                window.location.assign("/auth")
                return
              }
              const sessionId = auth.authState?.data?.sessionId
              if (sessionId && removeAccount(sessionId) > 0) return
              window.location.assign(
                process.env.NEXT_PUBLIC_KEYSTONE_URL +
                  "/auth/logout?redirectTo=" +
                  encodeURIComponent(window.location.origin)
              )
            }}
          >
            <LogOutIcon />
            Log Out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  )
}

function AboutClatterDialog({
  open,
  setOpen,
}: {
  open: boolean
  setOpen: (data: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>About Clatter</DialogTitle>
          <DialogDescription>
            Clatter is an open source communications platform built by Quntem
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            variant={"outline"}
            onClick={() =>
              window.open("https://github.com/Quntem/clatter-next/")
            }
          >
            <CodeIcon />
            GitHub
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
