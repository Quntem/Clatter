import { ArrowRight, BookOpen, ScrollText } from "lucide-react"
import Link from "next/link"

export function HomeHeader({ active }: { active?: "changelog" | "docs" }) {
  return (
    <header className="grid grid-cols-[1fr_auto_1fr] items-center px-[15dvw]">
      <Link href={"/"} className="flex items-center justify-self-start">
        <img
          width={32}
          height={32}
          src={"/home/icon/regular_48x48.png"}
          alt={"Clatter logo"}
        />
        <p className="ml-3 text-lg font-semibold">
          Clatter{" "}
          <span className="font-medium opacity-0 transition-opacity duration-500 hover:opacity-50">
            Next
          </span>
        </p>
      </Link>
      <nav className="flex items-center gap-6 font-semibold">
        <Link
          href="/changelog"
          className={`flex flex-row items-center gap-1.5 ${
            active === "changelog"
              ? "text-gradient font-bold"
              : "opacity-70 transition-opacity hover:opacity-100"
          }`}
        >
          <ScrollText size={20} />
          Changelog
        </Link>
        <Link
          href="/docs"
          className={`flex flex-row items-center gap-1.5 ${
            active === "docs"
              ? "text-gradient font-bold"
              : "opacity-70 transition-opacity hover:opacity-100"
          }`}
        >
          <BookOpen size={20} />
          Documentation
        </Link>
      </nav>
      <a href={"/client"} className="justify-self-end">
        <button className="frame primary flex flex-row items-center gap-2">
          Use Now <ArrowRight size={16} />
        </button>
      </a>
    </header>
  )
}
