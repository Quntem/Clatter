import { Button } from "@workspace/ui/components/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@workspace/ui/components/dialog"
import {
  Field,
  FieldDescription,
  FieldTitle,
} from "@workspace/ui/components/field"
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectGroup,
  SelectItem,
} from "@workspace/ui/components/select"
import { EyeIcon, LockIcon, PlusIcon } from "lucide-react"
import { useState } from "react"
import { trpc } from "./lib/trpc"
import { Input } from "@workspace/ui/components/input"
import { LIMITS } from "@workspace/backend/limits"
import { Switch } from "@workspace/ui/components/switch"

export function CreateDocumentDialog({
  open,
  setOpen,
  workspace,
  parentChannelId,
}: {
  open: boolean
  setOpen: (data: boolean) => void
  workspace: { data: any; refetch: () => Promise<unknown> }
  parentChannelId?: string
}) {
  const [documentName, setDocumentName] = useState("")
  const [documentVisibility, setDocumentVisibility] = useState<
    "PUBLIC" | "PRIVATE" | null
  >(null)
  const createDocument = trpc.document.create.useMutation({
    onSuccess: () => {
      workspace.refetch()
      setOpen(false)
    },
  })
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create Document</DialogTitle>
        </DialogHeader>
        <Field>
          <FieldTitle>Document Name</FieldTitle>
          <Input
            placeholder="Document Name"
            value={documentName}
            onChange={(ev) => setDocumentName(ev.target.value)}
            maxLength={LIMITS.channelName}
          />
        </Field>
        <Field>
          <FieldTitle>Visibility</FieldTitle>
          <Select
            value={documentVisibility}
            onValueChange={setDocumentVisibility}
          >
            <SelectTrigger>
              <SelectValue placeholder="Visibility" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="PUBLIC">
                  <EyeIcon /> Public
                </SelectItem>
                <SelectItem value="PRIVATE">
                  <LockIcon /> Private
                </SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
        <DialogFooter>
          <Button
            disabled={documentName == "" || documentVisibility == null}
            onClick={() => {
              if (workspace.data && documentVisibility !== null)
                createDocument.mutate({
                  name: documentName,
                  workspaceId: workspace.data.id,
                  visibility: documentVisibility,
                })
            }}
          >
            <PlusIcon />
            Create
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
