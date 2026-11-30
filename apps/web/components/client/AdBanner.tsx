export function AdBanner() {
  return (
    <div className="flex flex-col gap-1.5">
      <div
        role="complementary"
        aria-label="Advertisement"
        className="flex h-24 w-full items-center justify-center rounded-md bg-muted text-muted-foreground"
      >
        Ad here
      </div>
      <p className="text-center text-xs text-muted-foreground">
        Ads help keep Clatter free for everyone
      </p>
    </div>
  )
}
