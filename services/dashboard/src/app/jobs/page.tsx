"use client"

import { useEffect, useState } from "react"
import { api, Job } from "@/lib/api"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import Link from "next/link"

const statusColors: Record<string, string> = {
    DRAFT: "bg-gray-100 text-gray-800",
    GENERATED: "bg-blue-100 text-blue-800",
    APPROVED: "bg-green-100 text-green-800",
    REJECTED: "bg-red-100 text-red-800",
    POSTED: "bg-purple-100 text-purple-800",
}

export default function JobsPage() {
    const [jobs, setJobs] = useState<Job[]>([])
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        api.jobs.list().then(setJobs).finally(() => setLoading(false))
    }, [])

    if (loading) return <div className="text-center py-12 text-gray-500 animate-pulse">Loading jobs...</div>

    return (
        <div>
            <div className="flex justify-between items-center mb-8">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Job Postings</h1>
                    <p className="text-gray-500 mt-1">{jobs.length} total jobs</p>
                </div>
                <Link href="/jobs/new">
                    <Button>+ Create Job</Button>
                </Link>
            </div>

            {jobs.length === 0 ? (
                <Card>
                    <CardContent className="text-center py-12">
                        <p className="text-gray-500">No jobs yet. Create your first job posting!</p>
                    </CardContent>
                </Card>
            ) : (
                <div className="grid gap-4">
                    {jobs.map((job) => (
                        <Link key={job.id} href={`/jobs/${job.id}`}>
                            <Card className="hover:shadow-md transition-shadow cursor-pointer">
                                <CardHeader className="pb-2">
                                    <div className="flex justify-between items-start">
                                        <div>
                                            <CardTitle className="text-lg">{job.title}</CardTitle>
                                            <p className="text-sm text-gray-500 mt-1">{job.companyName} • {job.location}</p>
                                        </div>
                                        <Badge className={statusColors[job.status] || ""}>{job.status}</Badge>
                                    </div>
                                </CardHeader>
                                <CardContent>
                                    <div className="flex gap-4 text-sm text-gray-600">
                                        <span>📋 {job.experienceMin}-{job.experienceMax} yrs</span>
                                        {job.salaryRange && <span>💰 {job.salaryRange}</span>}
                                        <span>🏷️ {job.jobType.replace('_', ' ')}</span>
                                        <span>📅 {new Date(job.createdAt).toLocaleDateString()}</span>
                                        {job._count && <span>👤 {job._count.candidates} candidates</span>}
                                    </div>
                                    <div className="flex gap-2 mt-3 flex-wrap">
                                        {job.skills.slice(0, 5).map((skill) => (
                                            <Badge key={skill} variant="outline">{skill}</Badge>
                                        ))}
                                    </div>
                                </CardContent>
                            </Card>
                        </Link>
                    ))}
                </div>
            )}
        </div>
    )
}
