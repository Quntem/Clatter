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

export function CreateChannelDialog({
  open,
  setOpen,
  workspace,
  parentChannelId,
  onCreated,
}: {
  open: boolean
  setOpen: (data: boolean) => void
  workspace: { data: any; refetch: () => Promise<unknown> }
  parentChannelId?: string
  onCreated?: () => Promise<unknown>
}) {
  const [channelName, setChannelName] = useState("")
  const [channelVisibility, setChannelVisibility] = useState<
    "PUBLIC" | "PRIVATE" | null
  >(null)
  const [isDefault, setIsDefault] = useState(false)
  const createChannel = trpc.channel.create.useMutation({
    onSuccess: async () => {
      await Promise.all([workspace.refetch(), onCreated?.()])
      setOpen(false)
    },
  })
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create Channel</DialogTitle>
        </DialogHeader>
        <Field>
          <FieldTitle>Channel Name</FieldTitle>
          <FieldDescription>
            Channel Name must not contain spaces or uppercase letters
          </FieldDescription>
          <Input
            placeholder="Channel Name"
            value={channelName}
            onChange={(ev) => setChannelName(ev.target.value)}
            maxLength={LIMITS.channelName}
          />
        </Field>
        <Field>
          <FieldTitle>Visibility</FieldTitle>
          <Select
            value={channelVisibility}
            onValueChange={setChannelVisibility}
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
        <Field className="flex flex-row items-center">
          <div>
            <FieldTitle>Default Channel</FieldTitle>
            <FieldDescription>
              Add all current and future members
            </FieldDescription>
          </div>
          <Switch checked={isDefault} onCheckedChange={setIsDefault} />
        </Field>
        <DialogFooter>
          <Button
            disabled={
              channelName == "" ||
              channelName !== channelName.toLowerCase() ||
              channelVisibility == null ||
              channelName.includes(" ")
            }
            onClick={() => {
              if (workspace.data)
                createChannel.mutate({
                  name: channelName,
                  visibility: channelVisibility ?? "PUBLIC",
                  workspaceId: workspace.data.id,
                  parentChannelId,
                  default: isDefault,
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
