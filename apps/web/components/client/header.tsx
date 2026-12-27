import {
  ArrowLeftIcon,
  ArrowRightIcon,
  AppWindowIcon,
  Bug,
  CodeIcon,
  FileTextIcon,
  HashIcon,
  HistoryIcon,
  HouseIcon,
  InfoIcon,
  Layers3Icon,
  LogOutIcon,
  MessageSquareIcon,
  MonitorIcon,
  MoonIcon,
  Palette,
  ScrollText,
  SearchIcon,
  SettingsIcon,
  SidebarIcon,
  SunIcon,
  TrashIcon,
  UserIcon,
  UserRoundIcon,
  UsersIcon,
  XIcon,
} from "lucide-react"
import { Avatar, AvatarFallback } from "@workspace/ui/components/avatar"
import { useAuthContext } from "@/lib/auth"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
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

declare global {
  interface Window {
    clatterDesktop?: {
      version: string
      quit: () => void
      setTitleBarTheme: (colors: {
        color: string
        symbolColor: string
      }) => void
    }
  }
}

export function toElectronColor(color: string) {
  const canvas = document.createElement("canvas")
  canvas.width = 1
  canvas.height = 1
  const context = canvas.getContext("2d")
  if (!context) return color

  context.clearRect(0, 0, 1, 1)
  context.fillStyle = color
  context.fillRect(0, 0, 1, 1)
  const [red, green, blue, alpha] = context.getImageData(0, 0, 1, 1).data
  return `rgba(${red}, ${green}, ${blue}, ${(alpha ?? 255) / 255})`
}

function NavigationHistoryIcon({ pathname }: { pathname: string }) {
  let Icon = HouseIcon

  if (pathname.includes("/document/")) Icon = FileTextIcon
  else if (pathname.includes("/channel/")) Icon = MessageSquareIcon
  else if (pathname.includes("/channels")) Icon = HashIcon
  else if (pathname.includes("/directory/user/") || pathname.includes("/directory/group/")) Icon = UserRoundIcon
  else if (pathname.includes("/directory")) Icon = UsersIcon
  else if (pathname.includes("/documents")) Icon = FileTextIcon
  else if (pathname.includes("/apps")) Icon = AppWindowIcon
  else if (pathname.includes("/changelog")) Icon = ScrollText
  else if (pathname.startsWith("/client/") && pathname.split("/").length === 3) Icon = Layers3Icon

  return <Icon className="size-4 shrink-0 text-muted-foreground" />
}

export function ClientHeader() {
  const theme = useTheme()
  const debugEnabled = useDebugEnabled()
  const auth = useAuthContext()
  const workspaces = trpc.workspace.list.useQuery()
  const router = useRouter()
  const pathname = usePathname()
  const nav = useReadyNavigation()
  const [navigationHistory, setNavigationHistory] = useState<
    { pathname: string; title: string }[]
  >([])
  const [commandDialogOpen, setCommandDialogOpen] = useState(false)
  const [searchValue, setSearchValue] = useState("")
  const [aboutDialogOpen, setAboutDialogOpen] = useState(false)
  const [titlebarRightInset, setTitlebarRightInset] = useState(0)
  useEffect(() => {
    if (!window.clatterDesktop) return

    const updateTitlebarTheme = () => {
      const header = document.querySelector<HTMLElement>(".header")
      if (!header) return

      const styles = getComputedStyle(header)
      window.clatterDesktop?.setTitleBarTheme({
        color: toElectronColor(styles.backgroundColor),
        symbolColor: toElectronColor(styles.color),
      })
    }

    updateTitlebarTheme()
    const observer = new MutationObserver(updateTitlebarTheme)
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "data-workspace-theme"],
    })
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    type WindowControlsOverlay = EventTarget & {
      getTitlebarAreaRect: () => DOMRect
      visible: boolean
    }
    const overlay = (
      navigator as Navigator & { windowControlsOverlay?: WindowControlsOverlay }
    ).windowControlsOverlay
    if (!overlay) return

    const updateInset = () => {
      if (!overlay.visible) {
        setTitlebarRightInset(0)
        return
      }

      const titlebarArea = overlay.getTitlebarAreaRect()
      setTitlebarRightInset(
        Math.max(0, window.innerWidth - titlebarArea.right)
      )
    }

    updateInset()
    overlay.addEventListener("geometrychange", updateInset)
    window.addEventListener("resize", updateInset)
    return () => {
      overlay.removeEventListener("geometrychange", updateInset)
      window.removeEventListener("resize", updateInset)
    }
  }, [])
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
  const [logOutDialogOpen, setLogoutDialogOpen] = useState(false)
  const { setOpenMobile } = useSidebar()

  useEffect(() => {
    const storageKey = "clatter-navigation-history"
    let saved: { pathname: string; title: string }[] = []
    try {
      const parsed: unknown = JSON.parse(sessionStorage.getItem(storageKey) ?? "[]")
      if (Array.isArray(parsed)) {
        saved = parsed.filter(
          (entry): entry is { pathname: string; title: string } =>
            typeof entry === "object" &&
            entry !== null &&
            "pathname" in entry &&
            typeof entry.pathname === "string" &&
            "title" in entry &&
            typeof entry.title === "string"
        )
      }
    } catch {
      // Ignore unavailable or malformed session history.
    }

    const routeTitle = document.title.replace(/\s*-\s*Clatter$/, "").trim()
    const title = routeTitle && routeTitle !== "Client" ? routeTitle : pathname
    const currentEntry = { pathname, title }
    const next = [
      currentEntry,
      ...(saved[0]?.pathname === pathname ? saved.slice(1) : saved),
    ].slice(0, 20)
    setNavigationHistory(next)
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(next))
    } catch {
      // The in-memory history still works when storage is unavailable.
    }
  }, [pathname])
  return (
    <header
      className="relative flex h-10 w-full flex-row items-center border-b bg-muted header"
      style={{ paddingRight: titlebarRightInset }}
    >
      {/* <Button variant={"ghost"}>
            <p className="font-bold">Clatter</p> Web App
        </Button> */}
      <AboutClatterDialog open={aboutDialogOpen} setOpen={setAboutDialogOpen} />
      <Dialog onOpenChange={setLogoutDialogOpen} open={logOutDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Logout</DialogTitle>
            <DialogDescription>This will kog you out of all Quntem services on this device</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLogoutDialogOpen(false)}>
              <XIcon />Cancel
            </Button>
            <Button variant="destructive" onClick={() => {
              if (isDevAccount) {
                signOutDevAccount()
                window.location.assign("/auth")
                return
              }
              window.location.assign(
                process.env.NEXT_PUBLIC_KEYSTONE_URL +
                  "/auth/logout?redirectTo=" +
                  encodeURIComponent(window.location.origin)
              )
            }}>
              <LogOutIcon />Log Out
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {isMobile && (
        <Button
          variant={"ghost"}
          size={"icon"}
          className={"ml-1 nodrag"}
          onClick={() => setOpenMobile(true)}
        >
          <SidebarIcon />
          {/* <Kbd>⌘K</Kbd> */}
        </Button>
      )}
      {!isMobile && (
        <Menubar className={"ml-2 border-none nodrag"}>
          <MenubarMenu>
            <MenubarTrigger>File</MenubarTrigger>
            <MenubarContent>
              <MenubarGroup>
                <MenubarItem
                  onClick={() => {
                    if (window.clatterDesktop) {
                      window.clatterDesktop.quit()
                    } else {
                      window.close()
                    }
                  }}
                >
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
                        <MenubarRadioItem value="quntem">
                          Quntem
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
        <div className="flex flex-row items-center absolute left-[50%] translate-x-[-50%] gap-2">
          {window.clatterDesktop !== undefined && <div className="flex flex-row gap-0 nodrag">
            <Button variant="ghost" size="icon" onClick={() => history.back()}>
              <ArrowLeftIcon />
            </Button>
            <Button variant="ghost" size="icon" onClick={() => history.forward()}>
              <ArrowRightIcon />
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="ghost" size="icon">
                <HistoryIcon />
              </Button>} />
              <DropdownMenuContent align="start" className="max-h-80 w-72 overflow-y-auto">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>Navigation history</DropdownMenuLabel>
                  {navigationHistory.length === 0 ? (
                    <DropdownMenuItem disabled>No navigation history yet</DropdownMenuItem>
                  ) : (
                    navigationHistory.map((entry, index) => (
                    <DropdownMenuItem
                      key={`${entry.pathname}-${index}`}
                      className="gap-2"
                      onClick={() => router.push(entry.pathname)}
                    >
                      <NavigationHistoryIcon pathname={entry.pathname} />
                      <span className="max-w-full truncate">
                        {index === 0 ? `Current: ${entry.title}` : entry.title}
                      </span>
                      {/* <span className="max-w-full truncate text-xs text-muted-foreground">
                        {entry.pathname}
                      </span> */}
                    </DropdownMenuItem>
                    ))
                  )}
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>}
          <Button
            variant={"outline"}
            className={`max-h-7 w-150 bg-white nodrag`}
            onClick={() => setCommandDialogOpen(true)}
          >
            <SearchIcon />
            Search Workspace
            {/* <Kbd>⌘K</Kbd> */}
          </Button>
          {window.clatterDesktop !== undefined && <div className="w-[96px]" />}
        </div>
      )}
      <CommandDialog
        open={commandDialogOpen}
        onOpenChange={(open) => {
          setCommandDialogOpen(open)
          if (!open) setSearchValue("")
        }}
        className="top-2 min-w-150 nodrag"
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
                          router.push(`/client/${workspaceSlug}/directory/user/${user.id}`)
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
            "mr-2 nodrag " + (pathname === changelogPath ? "bg-foreground/10" : "")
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
          className={"nodrag " + pathname === changelogPath ? "bg-foreground/10" : ""}
          onClick={() => router.push(changelogPath)}
        >
          <ScrollText />
        </Button>
      )}
      {isMobile && (
        <Button
          variant={"ghost"}
          size={"icon"}
          className={"mr-2 nodrag"}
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
                  <Avatar size={"default"} className="mr-2 size-7 nodrag">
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
        <DropdownMenuContent className="w-auto">
          {/* <DropdownMenuItem>
                    <SettingsIcon />
                    Settings
                </DropdownMenuItem>
                <DropdownMenuSeparator /> */}
          <DropdownMenuItem onClick={() => window.open(process.env.NEXT_PUBLIC_KEYSTONE_FRONTEND_URL + "/account")}>
              <SettingsIcon />
              Account Settings
          </DropdownMenuItem>
          <DropdownMenuItem
            variant="destructive"
            onClick={() => {
              setLogoutDialogOpen(true)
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
            onClick={() => window.open("https://github.com/Quntem/Clatter/")}
          >
            <CodeIcon />
            GitHub
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
