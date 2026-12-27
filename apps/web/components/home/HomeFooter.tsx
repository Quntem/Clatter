import Link from "next/link"

export function HomeFooter() {
  return (
    <footer className="bg-background-0 flex flex-row flex-wrap items-center gap-6 px-[15dvw] py-16">
      <div className="flex flex-col gap-2">
        <h2 className="flex flex-row items-end gap-3 text-3xl font-bold">
          <span className="text-gradient">Clatter</span>
          <span className="flex flex-row items-center gap-1.5 text-sm font-semibold opacity-80">
            by <img src={"/home/icon/quntem_24x24.png"} alt="" /> Quntem
          </span>
        </h2>
        <p className="text-sm">
          A user-friendly designed application for workplaces big and small.
        </p>
      </div>
      <nav className="ml-auto flex flex-row gap-6 text-sm font-semibold">
        <Link href="/" className="opacity-70 hover:opacity-100">
          Home
        </Link>
        <Link href="/changelog" className="opacity-70 hover:opacity-100">
          Changelog
        </Link>
        <Link href="/docs" className="opacity-70 hover:opacity-100">
          Documentation
        </Link>
        <a
          href="https://github.com/Quntem/Clatter/releases/tag/desktop-v1.0.0"
          className="opacity-70 hover:opacity-100"
        >
          Download Desktop
        </a>
        <a
          href="https://github.com/Quntem/Clatter/"
          className="opacity-70 hover:opacity-100"
        >
          GitHub
        </a>
      </nav>
    </footer>
  )
}
