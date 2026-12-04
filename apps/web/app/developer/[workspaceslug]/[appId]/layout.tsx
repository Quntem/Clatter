export default function DeveloperAppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <main className="min-w-0 flex-1 p-6">{children}</main>
}
