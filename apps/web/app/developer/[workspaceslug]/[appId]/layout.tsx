export default function DeveloperAppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <main className="min-h-0 min-w-0 flex-1 overflow-y-auto p-6">
      {children}
    </main>
  )
}
