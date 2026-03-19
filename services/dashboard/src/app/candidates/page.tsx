"use client"

import { useEffect, useState } from "react"
import { api, Candidate } from "@/lib/api"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import Link from "next/link"

const sourceColors: Record<string, string> = {
    WHATSAPP: "bg-green-100 text-green-700",
    EMAIL: "bg-blue-100 text-blue-700",
    LINKEDIN: "bg-sky-100 text-sky-700",
    MANUAL: "bg-gray-100 text-gray-700",
}

const statusColors: Record<string, string> = {
    NEW: "bg-yellow-100 text-yellow-700",
    HR_REVIEW: "bg-blue-100 text-blue-700",
    TL_REVIEW: "bg-indigo-100 text-indigo-700",
    SELECTED: "bg-green-100 text-green-700",
    REJECTED: "bg-red-100 text-red-700",
}

const sourceIcons: Record<string, string> = {
    WHATSAPP: "💬",
    EMAIL: "📧",
    LINKEDIN: "🔗",
    MANUAL: "✏️",
}

export default function CandidatesPage() {
    const [candidates, setCandidates] = useState<Candidate[]>([])
    const [loading, setLoading] = useState(true)
    const [search, setSearch] = useState("")
    const [sourceFilter, setSourceFilter] = useState("ALL")
    const [statusFilter, setStatusFilter] = useState("ALL")

    useEffect(() => {
        api.candidates.list().then(setCandidates).catch(console.error).finally(() => setLoading(false))
    }, [])

    // Client-side filtering
    const filtered = candidates.filter((c) => {
        if (sourceFilter !== "ALL" && c.source !== sourceFilter) return false
        if (statusFilter !== "ALL" && c.status !== statusFilter) return false
        if (search) {
            const q = search.toLowerCase()
            return (
                c.fullName.toLowerCase().includes(q) ||
                (c.email && c.email.toLowerCase().includes(q)) ||
                (c.currentRole && c.currentRole.toLowerCase().includes(q)) ||
                c.skills.some(s => s.toLowerCase().includes(q))
            )
        }
        return true
    })

    if (loading) return <div className="text-center py-12 text-gray-500 animate-pulse">Loading candidates...</div>

    return (
        <div>
            <div className="mb-6">
                <h1 className="text-2xl font-bold text-gray-900">Candidates</h1>
                <p className="text-gray-500 mt-1">{candidates.length} total candidates</p>
            </div>

            {/* Filters */}
            <div className="flex gap-3 mb-6">
                <Input
                    placeholder="Search by name, email, role, or skill..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="max-w-sm"
                />
                <Select value={sourceFilter} onValueChange={setSourceFilter}>
                    <SelectTrigger className="w-[150px]">
                        <SelectValue placeholder="Source" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="ALL">All Sources</SelectItem>
                        <SelectItem value="WHATSAPP">WhatsApp</SelectItem>
                        <SelectItem value="EMAIL">Email</SelectItem>
                        <SelectItem value="LINKEDIN">LinkedIn</SelectItem>
                        <SelectItem value="MANUAL">Manual</SelectItem>
                    </SelectContent>
                </Select>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="w-[150px]">
                        <SelectValue placeholder="Status" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="ALL">All Statuses</SelectItem>
                        <SelectItem value="NEW">New</SelectItem>
                        <SelectItem value="HR_REVIEW">HR Review</SelectItem>
                        <SelectItem value="TL_REVIEW">TL Review</SelectItem>
                        <SelectItem value="SELECTED">Selected</SelectItem>
                        <SelectItem value="REJECTED">Rejected</SelectItem>
                    </SelectContent>
                </Select>
                <div className="ml-auto text-sm text-gray-500 self-center">
                    {filtered.length} result{filtered.length !== 1 ? 's' : ''}
                </div>
            </div>

            {/* Candidate List */}
            {filtered.length === 0 ? (
                <Card>
                    <CardContent className="text-center py-12">
                        <p className="text-gray-400">No candidates found{search ? ` matching "${search}"` : ''}</p>
                    </CardContent>
                </Card>
            ) : (
                <div className="bg-white rounded-xl border overflow-hidden">
                    <table className="w-full">
                        <thead>
                            <tr className="bg-gray-50 border-b text-left">
                                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase">Candidate</th>
                                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase">Skills</th>
                                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase">Exp</th>
                                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase">Source</th>
                                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase">Score</th>
                                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase">Status</th>
                                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase">Date</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filtered.map((c) => (
                                <Link key={c.id} href={`/candidates/${c.id}`} className="contents">
                                    <tr className="border-b hover:bg-gray-50 transition-colors cursor-pointer">
                                        <td className="py-3 px-4">
                                            <div>
                                                <p className="text-sm font-medium text-gray-900">{c.fullName}</p>
                                                <p className="text-xs text-gray-500">{c.email || c.phone || c.currentRole || '—'}</p>
                                            </div>
                                        </td>
                                        <td className="py-3 px-4">
                                            <div className="flex gap-1 flex-wrap max-w-[200px]">
                                                {c.skills.slice(0, 3).map((s) => (
                                                    <span key={s} className="text-[11px] bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">{s}</span>
                                                ))}
                                                {c.skills.length > 3 && (
                                                    <span className="text-[11px] text-gray-400">+{c.skills.length - 3}</span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="py-3 px-4 text-sm text-gray-600">
                                            {c.experienceYears != null ? `${c.experienceYears} yr` : '—'}
                                        </td>
                                        <td className="py-3 px-4">
                                            <Badge className={sourceColors[c.source] || ""}>{sourceIcons[c.source]} {c.source}</Badge>
                                        </td>
                                        <td className="py-3 px-4">
                                            {c.aiScore != null ? (
                                                <div className="flex items-center gap-2">
                                                    <div className="w-12 h-2 bg-gray-200 rounded-full overflow-hidden">
                                                        <div
                                                            className={`h-full rounded-full ${c.aiScore >= 70 ? 'bg-green-500' : c.aiScore >= 40 ? 'bg-yellow-500' : 'bg-red-500'}`}
                                                            style={{ width: `${c.aiScore}%` }}
                                                        />
                                                    </div>
                                                    <span className="text-xs font-medium text-gray-600">{c.aiScore}</span>
                                                </div>
                                            ) : (
                                                <span className="text-xs text-gray-400">—</span>
                                            )}
                                        </td>
                                        <td className="py-3 px-4">
                                            <Badge className={statusColors[c.status] || ""}>{c.status.replace('_', ' ')}</Badge>
                                        </td>
                                        <td className="py-3 px-4 text-xs text-gray-500">
                                            {new Date(c.createdAt).toLocaleDateString()}
                                        </td>
                                    </tr>
                                </Link>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    )
}
