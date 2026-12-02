import { trpc } from "@/lib/trpc"
import { skipToken } from "@tanstack/react-query"
import { LIMITS } from "@workspace/backend/limits"
import { Button } from "@workspace/ui/components/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@workspace/ui/components/dialog"
import { Field, FieldTitle } from "@workspace/ui/components/field"
import { Input } from "@workspace/ui/components/input"
import { Separator } from "@workspace/ui/components/separator"
import { Check, Copy, Link, PlusIcon, Trash } from "lucide-react"
import { useState } from "react"

export function InviteUserDialog({
  open,
  setOpen,
  workspace,
}: {
  open: boolean
  setOpen: (data: boolean) => void
  workspace: { data: any; refetch: () => Promise<unknown> }
}) {
  const [userEmail, setUserEmail] = useState("")
  const inviteMember = trpc.workspace.invite.useMutation({
    onSuccess: () => {
      workspace.refetch()
      setOpen(false)
    },
  })
  const links = trpc.workspace.listInviteLinks.useQuery(
    open && workspace.data?.id ? { workspaceId: workspace.data.id } : skipToken
  )
  const createLink = trpc.workspace.createInviteLink.useMutation({
    onSuccess: () => links.refetch(),
  })
  const revokeLink = trpc.workspace.revokeInviteLink.useMutation({
    onSuccess: () => links.refetch(),
  })
  const [copied, setCopied] = useState<string | null>(null)
  const linkUrl = (code: string) => `${window.location.origin}/join/${code}`
  const copy = async (code: string) => {
    await navigator.clipboard.writeText(linkUrl(code))
    setCopied(code)
    setTimeout(() => setCopied(null), 1500)
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Invite User To "{workspace?.data?.name}"</DialogTitle>
        </DialogHeader>
        <Field>
          <FieldTitle>Email</FieldTitle>
          <Input
            placeholder="Email"
            value={userEmail}
            onChange={(ev) => setUserEmail(ev.target.value)}
            maxLength={LIMITS.email}
          />
        </Field>
        <Separator />
        <div className="flex flex-col gap-2">
          <div className="flex flex-row items-center">
            <FieldTitle>Share link</FieldTitle>
            <div className="flex-1" />
            <Button
              size={"sm"}
              variant={"outline"}
              disabled={createLink.isPending}
              onClick={() => {
                createLink.mutate({
                  workspaceId: workspace.data.id,
                  expiresInDays: 7,
                })
              }}
            >
              <Link /> New link
            </Button>
          </div>
          {links.data?.map((link) => (
            <div key={link.id} className="flex flex-row items-center gap-1">
              <Input
                readOnly
                value={linkUrl(link.code)}
                onFocus={(ev) => ev.target.select()}
              />
              <Button
                size={"icon"}
                variant={"ghost"}
                title="Copy link"
                onClick={() => copy(link.code)}
              >
                {copied === link.code ? <Check /> : <Copy />}
              </Button>
              <Button
                size={"icon"}
                variant={"ghost"}
                title="Revoke link"
                className="text-destructive"
                onClick={() => {
                  revokeLink.mutate({
                    workspaceId: workspace.data.id,
                    linkId: link.id,
                  })
                }}
              >
                <Trash />
              </Button>
            </div>
          ))}
          {links.data?.length === 0 && (
            <p className="text-sm text-muted-foreground">No active links.</p>
          )}
        </div>
        <DialogFooter>
          <Button
            onClick={() => {
              inviteMember.mutate({
                email: userEmail,
                workspaceId: workspace.data.id,
              })
            }}
          >
            <PlusIcon />
            Add User
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
