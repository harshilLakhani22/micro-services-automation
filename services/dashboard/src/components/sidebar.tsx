"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

const navItems = [
    { href: "/", label: "Dashboard", icon: "📊" },
    { href: "/jobs", label: "Jobs", icon: "💼" },
    { href: "/candidates", label: "Candidates", icon: "👤" },
    { href: "/jobs/new", label: "Create Job", icon: "➕" },
]

export function Sidebar() {
    const pathname = usePathname()

    const isActive = (href: string) => {
        if (href === "/") return pathname === "/"
        if (href === "/jobs") return pathname === "/jobs" || (pathname.startsWith("/jobs/") && !pathname.startsWith("/jobs/new"))
        return pathname.startsWith(href)
    }

    return (
        <aside className="fixed left-0 top-0 bottom-0 w-64 bg-gray-900 text-white flex flex-col z-50">
            {/* Logo */}
            <div className="px-6 py-5 border-b border-gray-800">
                <Link href="/" className="flex items-center gap-3">
                    <div className="w-9 h-9 bg-indigo-500 rounded-lg flex items-center justify-center text-white font-bold text-lg">
                        H
                    </div>
                    <div>
                        <h1 className="text-base font-bold tracking-tight">HR Automation</h1>
                        <p className="text-[11px] text-gray-400 -mt-0.5">Infinity Corp</p>
                    </div>
                </Link>
            </div>

            {/* Nav Items */}
            <nav className="flex-1 px-3 py-4 space-y-1">
                {navItems.map((item) => (
                    <Link
                        key={item.href}
                        href={item.href}
                        className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 ${isActive(item.href)
                                ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/30"
                                : "text-gray-400 hover:text-white hover:bg-gray-800"
                            }`}
                    >
                        <span className="text-lg">{item.icon}</span>
                        <span>{item.label}</span>
                    </Link>
                ))}
            </nav>

            {/* Footer */}
            <div className="px-4 py-4 border-t border-gray-800">
                <div className="flex items-center gap-3 px-2">
                    <div className="w-8 h-8 bg-gray-700 rounded-full flex items-center justify-center text-sm">
                        👤
                    </div>
                    <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-200 truncate">HR Admin</p>
                        <p className="text-[11px] text-gray-500 truncate">hr@infinitycorp.tech</p>
                    </div>
                </div>
            </div>
        </aside>
    )
}
