"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { api, Candidate } from "@/lib/api"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { toast } from "sonner"

const sourceColors: Record<string, string> = {
    WHATSAPP: "bg-green-100 text-green-700",
    EMAIL: "bg-blue-100 text-blue-700",
    LINKEDIN: "bg-sky-100 text-sky-700",
    MANUAL: "bg-gray-100 text-gray-700",
}

const statusConfig: { label: string; value: string; color: string }[] = [
    { label: "New", value: "NEW", color: "bg-yellow-100 text-yellow-700 border-yellow-300" },
    { label: "HR Review", value: "HR_REVIEW", color: "bg-blue-100 text-blue-700 border-blue-300" },
    { label: "TL Review", value: "TL_REVIEW", color: "bg-indigo-100 text-indigo-700 border-indigo-300" },
    { label: "Selected", value: "SELECTED", color: "bg-green-100 text-green-700 border-green-300" },
    { label: "Rejected", value: "REJECTED", color: "bg-red-100 text-red-700 border-red-300" },
]

export default function CandidateDetail() {
    const { id } = useParams<{ id: string }>()
    const router = useRouter()
    const [candidate, setCandidate] = useState<Candidate | null>(null)
    const [loading, setLoading] = useState(true)
    const [statusLoading, setStatusLoading] = useState("")

    useEffect(() => {
        api.candidates.get(id).then(setCandidate).catch(() => toast.error("Failed to load candidate")).finally(() => setLoading(false))
    }, [id])

    const handleStatusChange = async (newStatus: string) => {
        setStatusLoading(newStatus)
        try {
            const updated = await api.candidates.updateStatus(id, newStatus)
            setCandidate(updated)
            toast.success(`Status updated to ${newStatus.replace('_', ' ')}`)
        } catch (err: any) {
            toast.error(err.message)
        } finally {
            setStatusLoading("")
        }
    }

    if (loading) return <div className="text-center py-12 text-gray-400 animate-pulse">Loading candidate...</div>
    if (!candidate) return <div className="text-center py-12 text-red-500">Candidate not found</div>

    const workExperience = Array.isArray(candidate.workExperience) ? candidate.workExperience : []
    const education = Array.isArray(candidate.education) ? candidate.education : []

    return (
        <div className="max-w-5xl mx-auto">
            {/* Header */}
            <div className="flex justify-between items-start mb-8">
                <div>
                    <div className="flex items-center gap-3 mb-2">
                        <h1 className="text-3xl font-bold text-gray-900">{candidate.fullName}</h1>
                        <Badge className={sourceColors[candidate.source]}>{candidate.source}</Badge>
                    </div>
                    <p className="text-gray-500">{candidate.currentRole || "No role specified"}</p>
                </div>
                <Button variant="outline" onClick={() => router.back()} className="shrink-0">← Back</Button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* LEFT COLUMN - Main Info */}
                <div className="lg:col-span-2 space-y-6">
                    {/* Contact Info */}
                    <Card>
                        <CardHeader><CardTitle className="text-lg">📞 Contact Information</CardTitle></CardHeader>
                        <CardContent>
                            <div className="grid grid-cols-2 gap-4">
                                {candidate.email && (
                                    <div className="bg-gray-50 rounded-lg p-3">
                                        <p className="text-xs text-gray-500 uppercase font-semibold mb-1">Email</p>
                                        <p className="text-sm font-medium text-gray-900">{candidate.email}</p>
                                    </div>
                                )}
                                {candidate.phone && (
                                    <div className="bg-gray-50 rounded-lg p-3">
                                        <p className="text-xs text-gray-500 uppercase font-semibold mb-1">Phone</p>
                                        <p className="text-sm font-medium text-gray-900">{candidate.phone}</p>
                                    </div>
                                )}
                                {candidate.location && (
                                    <div className="bg-gray-50 rounded-lg p-3">
                                        <p className="text-xs text-gray-500 uppercase font-semibold mb-1">Location</p>
                                        <p className="text-sm font-medium text-gray-900">{candidate.location}</p>
                                    </div>
                                )}
                                {candidate.experienceYears != null && (
                                    <div className="bg-gray-50 rounded-lg p-3">
                                        <p className="text-xs text-gray-500 uppercase font-semibold mb-1">Experience</p>
                                        <p className="text-sm font-medium text-gray-900">{candidate.experienceYears} years</p>
                                    </div>
                                )}
                            </div>
                        </CardContent>
                    </Card>

                    {/* Skills */}
                    {candidate.skills.length > 0 && (
                        <Card>
                            <CardHeader><CardTitle className="text-lg">🛠️ Skills</CardTitle></CardHeader>
                            <CardContent>
                                <div className="flex flex-wrap gap-2">
                                    {candidate.skills.map((skill) => (
                                        <Badge key={skill} variant="outline" className="text-sm px-3 py-1">{skill}</Badge>
                                    ))}
                                </div>
                            </CardContent>
                        </Card>
                    )}

                    {/* AI Summary */}
                    {candidate.aiSummary && (
                        <Card>
                            <CardHeader><CardTitle className="text-lg">🤖 AI Summary</CardTitle></CardHeader>
                            <CardContent>
                                <p className="text-sm text-gray-700 leading-relaxed bg-indigo-50 border border-indigo-100 rounded-xl p-4">{candidate.aiSummary}</p>
                            </CardContent>
                        </Card>
                    )}

                    {/* Work Experience */}
                    {workExperience.length > 0 && (
                        <Card>
                            <CardHeader><CardTitle className="text-lg">💼 Work Experience</CardTitle></CardHeader>
                            <CardContent className="space-y-4">
                                {workExperience.map((exp: any, i: number) => (
                                    <div key={i} className="border-l-2 border-indigo-200 pl-4">
                                        <p className="font-semibold text-gray-900">{exp.role || 'Role not specified'}</p>
                                        <p className="text-sm text-gray-500">{exp.company} {exp.duration ? `• ${exp.duration}` : ''}</p>
                                        {exp.description && <p className="text-sm text-gray-600 mt-1">{exp.description}</p>}
                                    </div>
                                ))}
                            </CardContent>
                        </Card>
                    )}

                    {/* Education */}
                    {education.length > 0 && (
                        <Card>
                            <CardHeader><CardTitle className="text-lg">🎓 Education</CardTitle></CardHeader>
                            <CardContent className="space-y-3">
                                {education.map((edu: any, i: number) => (
                                    <div key={i} className="border-l-2 border-green-200 pl-4">
                                        <p className="font-semibold text-gray-900">{edu.degree || 'Degree not specified'}</p>
                                        <p className="text-sm text-gray-500">{edu.institution} {edu.year ? `• ${edu.year}` : ''}</p>
                                    </div>
                                ))}
                            </CardContent>
                        </Card>
                    )}
                </div>

                {/* RIGHT COLUMN - Status & Actions */}
                <div className="space-y-6">
                    {/* Status */}
                    <Card>
                        <CardHeader><CardTitle className="text-lg">📊 Status</CardTitle></CardHeader>
                        <CardContent className="space-y-2">
                            {statusConfig.map((s) => (
                                <button
                                    key={s.value}
                                    onClick={() => handleStatusChange(s.value)}
                                    disabled={candidate.status === s.value || !!statusLoading}
                                    className={`w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium transition-all border ${candidate.status === s.value
                                            ? `${s.color} border ring-2 ring-offset-1 ring-current/20`
                                            : "border-gray-200 text-gray-600 hover:bg-gray-50"
                                        } ${statusLoading === s.value ? 'opacity-50' : ''}`}
                                >
                                    {candidate.status === s.value ? '✓ ' : ''}{s.label}
                                </button>
                            ))}
                        </CardContent>
                    </Card>

                    {/* AI Score */}
                    {candidate.aiScore != null && (
                        <Card>
                            <CardHeader><CardTitle className="text-lg">🎯 AI Match Score</CardTitle></CardHeader>
                            <CardContent>
                                <div className="text-center">
                                    <div className="text-5xl font-bold text-indigo-600">{candidate.aiScore}</div>
                                    <p className="text-sm text-gray-500 mt-1">out of 100</p>
                                    <div className="w-full h-3 bg-gray-200 rounded-full mt-3 overflow-hidden">
                                        <div
                                            className={`h-full rounded-full transition-all ${candidate.aiScore >= 70 ? 'bg-green-500' : candidate.aiScore >= 40 ? 'bg-yellow-500' : 'bg-red-500'
                                                }`}
                                            style={{ width: `${candidate.aiScore}%` }}
                                        />
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    )}

                    {/* Metadata */}
                    <Card>
                        <CardHeader><CardTitle className="text-lg">📋 Metadata</CardTitle></CardHeader>
                        <CardContent className="space-y-3 text-sm">
                            <div className="flex justify-between">
                                <span className="text-gray-500">Source</span>
                                <Badge className={sourceColors[candidate.source]}>{candidate.source}</Badge>
                            </div>
                            {candidate.waPhone && (
                                <div className="flex justify-between">
                                    <span className="text-gray-500">WA Phone</span>
                                    <span className="text-gray-900">{candidate.waPhone}</span>
                                </div>
                            )}
                            <Separator />
                            <div className="flex justify-between">
                                <span className="text-gray-500">Created</span>
                                <span className="text-gray-900">{new Date(candidate.createdAt).toLocaleString()}</span>
                            </div>
                            {candidate.rawFileUrl && (
                                <a href={candidate.rawFileUrl} target="_blank" rel="noopener noreferrer" className="block w-full">
                                    <Button variant="outline" className="w-full mt-2">📄 View Original Resume</Button>
                                </a>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>
        </div>
    )
}
