"use client"

import { useEffect, useState } from "react"
import { api, DashboardStats } from "@/lib/api"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import Link from "next/link"

const sourceColors: Record<string, string> = {
  WHATSAPP: "bg-green-100 text-green-700",
  EMAIL: "bg-blue-100 text-blue-700",
  LINKEDIN: "bg-sky-100 text-sky-700",
  MANUAL: "bg-gray-100 text-gray-700",
}

const statusColors: Record<string, string> = {
  DRAFT: "bg-gray-100 text-gray-700",
  GENERATED: "bg-blue-100 text-blue-700",
  APPROVED: "bg-green-100 text-green-700",
  REJECTED: "bg-red-100 text-red-700",
  POSTED: "bg-purple-100 text-purple-700",
}

export default function Dashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.stats().then(setStats).catch(console.error).finally(() => setLoading(false))
  }, [])

  if (loading) return (
    <div className="flex items-center justify-center min-h-[400px]">
      <div className="text-gray-400 text-lg animate-pulse">Loading dashboard...</div>
    </div>
  )

  if (!stats) return <div className="text-center py-12 text-red-500">Failed to load stats</div>

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-500 mt-1">Overview of your hiring pipeline</p>
      </div>

      {/* Job Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
        <StatCard label="Total Jobs" value={stats.jobs.total} color="bg-indigo-50 text-indigo-700 border-indigo-200" />
        <StatCard label="Draft" value={stats.jobs.draft} color="bg-gray-50 text-gray-700 border-gray-200" />
        <StatCard label="Generated" value={stats.jobs.generated} color="bg-blue-50 text-blue-700 border-blue-200" />
        <StatCard label="Approved" value={stats.jobs.approved} color="bg-green-50 text-green-700 border-green-200" />
        <StatCard label="Posted" value={stats.jobs.posted} color="bg-purple-50 text-purple-700 border-purple-200" />
      </div>

      {/* Candidate Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
        <StatCard label="Total Candidates" value={stats.candidates.total} color="bg-indigo-50 text-indigo-700 border-indigo-200" />
        <StatCard label="WhatsApp" value={stats.candidates.whatsapp} color="bg-green-50 text-green-700 border-green-200" icon="💬" />
        <StatCard label="Email" value={stats.candidates.email} color="bg-blue-50 text-blue-700 border-blue-200" icon="📧" />
        <StatCard label="LinkedIn" value={stats.candidates.linkedin} color="bg-sky-50 text-sky-700 border-sky-200" icon="🔗" />
        <StatCard label="Manual" value={stats.candidates.manual} color="bg-gray-50 text-gray-700 border-gray-200" icon="✏️" />
      </div>

      {/* Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Jobs */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex justify-between items-center">
              <CardTitle className="text-lg">Recent Jobs</CardTitle>
              <Link href="/jobs" className="text-sm text-indigo-600 hover:underline">View all →</Link>
            </div>
          </CardHeader>
          <CardContent>
            {stats.recentJobs.length === 0 ? (
              <p className="text-gray-400 text-sm py-4 text-center">No jobs yet</p>
            ) : (
              <div className="space-y-3">
                {stats.recentJobs.map((job: any) => (
                  <Link key={job.id} href={`/jobs/${job.id}`} className="block">
                    <div className="flex items-center justify-between p-3 rounded-lg hover:bg-gray-50 transition-colors">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-gray-900 truncate">{job.title}</p>
                        <p className="text-xs text-gray-500">{job.companyName} • {new Date(job.createdAt).toLocaleDateString()}</p>
                      </div>
                      <Badge className={`ml-3 ${statusColors[job.status] || ''}`}>{job.status}</Badge>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Candidates */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex justify-between items-center">
              <CardTitle className="text-lg">Recent Candidates</CardTitle>
              <Link href="/candidates" className="text-sm text-indigo-600 hover:underline">View all →</Link>
            </div>
          </CardHeader>
          <CardContent>
            {stats.recentCandidates.length === 0 ? (
              <p className="text-gray-400 text-sm py-4 text-center">No candidates yet</p>
            ) : (
              <div className="space-y-3">
                {stats.recentCandidates.map((c: any) => (
                  <Link key={c.id} href={`/candidates/${c.id}`} className="block">
                    <div className="flex items-center justify-between p-3 rounded-lg hover:bg-gray-50 transition-colors">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-gray-900 truncate">{c.fullName}</p>
                        <p className="text-xs text-gray-500">{c.currentRole || 'No role'} • {c.email || c.phone || 'No contact'}</p>
                      </div>
                      <Badge className={`ml-3 ${sourceColors[c.source] || ''}`}>{c.source}</Badge>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <div className="flex gap-4 mt-8">
        <Link href="/jobs/new" className="flex-1">
          <Card className="hover:shadow-md transition-shadow cursor-pointer border-dashed border-2 border-indigo-200 bg-indigo-50/30">
            <CardContent className="flex items-center justify-center py-6 gap-3">
              <span className="text-2xl">➕</span>
              <span className="font-semibold text-indigo-700">Create New Job</span>
            </CardContent>
          </Card>
        </Link>
        <Link href="/candidates" className="flex-1">
          <Card className="hover:shadow-md transition-shadow cursor-pointer border-dashed border-2 border-green-200 bg-green-50/30">
            <CardContent className="flex items-center justify-center py-6 gap-3">
              <span className="text-2xl">👤</span>
              <span className="font-semibold text-green-700">View Candidates</span>
            </CardContent>
          </Card>
        </Link>
      </div>
    </div>
  )
}

function StatCard({ label, value, color, icon }: { label: string; value: number; color: string; icon?: string }) {
  return (
    <div className={`rounded-xl border p-4 ${color}`}>
      <p className="text-xs font-semibold uppercase tracking-wider opacity-75">{icon ? `${icon} ` : ''}{label}</p>
      <p className="text-3xl font-bold mt-1">{value}</p>
    </div>
  )
}
