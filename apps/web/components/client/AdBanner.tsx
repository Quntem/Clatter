export function AdBanner() {
  return (
    <div className="flex flex-col gap-1.5">
      <div role="complementary" aria-label="Advertisement" className="bg-muted text-muted-foreground flex h-24 w-full items-center justify-center rounded-md">
        Ad here
      </div>
      <p className="text-muted-foreground text-center text-xs">
        Ads help keep Clatter free for everyone
      </p>
    </div>
  )
}