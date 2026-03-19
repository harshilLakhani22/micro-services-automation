"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { api, Job, Candidate, TemplatePreview } from "@/lib/api"
import Link from "next/link"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { toast } from "sonner"

const statusColors: Record<string, string> = {
  DRAFT: "bg-gray-100 text-gray-700 border border-gray-300",
  GENERATED: "bg-blue-100 text-blue-700 border border-blue-300",
  APPROVED: "bg-green-100 text-green-700 border border-green-300",
  REJECTED: "bg-red-100 text-red-700 border border-red-300",
  POSTED: "bg-purple-100 text-purple-700 border border-purple-300",
}

export default function JobDetail() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const [job, setJob] = useState<Job | null>(null)
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState("")
  const [activeTab, setActiveTab] = useState<"linkedin" | "whatsapp">("linkedin")

  // Template state
  const [templatePreviews, setTemplatePreviews] = useState<TemplatePreview[]>([])
  const [selectedTemplate, setSelectedTemplate] = useState<string>("")
  const [previewsLoading, setPreviewsLoading] = useState(false)

  // Candidates state
  const [matchedCandidates, setMatchedCandidates] = useState<Candidate[]>([])
  const [shortlistLoading, setShortlistLoading] = useState(false)
  const [showCandidates, setShowCandidates] = useState(false)

  const fetchJob = async () => {
    try {
      const data = await api.jobs.get(id)
      setJob(data)
      return data
    } catch (err: any) {
      toast.error(err.message)
      return null
    } finally {
      setLoading(false)
    }
  }

  const fetchCandidates = async () => {
    try {
      const data = await api.jobs.getCandidates(id)
      setMatchedCandidates(data)
    } catch { }
  }

  const handleShortlist = async () => {
    setShortlistLoading(true)
    try {
      await api.jobs.shortlist(id)
      await fetchCandidates()
      toast.success("AI shortlisting complete!")
    } catch (err: any) {
      toast.error("Shortlisting failed: " + err.message)
    } finally {
      setShortlistLoading(false)
    }
  }

  // On load: fetch job, then auto-generate template previews if DRAFT
  useEffect(() => {
    fetchJob().then((data) => {
      if (data && data.status === "DRAFT" && templatePreviews.length === 0) {
        loadPreviews()
      }
    })
    fetchCandidates()
  }, [id])

  const loadPreviews = async () => {
    setPreviewsLoading(true)
    try {
      const previews = await api.jobs.generatePreviews(id)
      setTemplatePreviews(previews)
      if (previews.length > 0) setSelectedTemplate(previews[0].templateId)
    } catch (err: any) {
      toast.error("Failed to generate previews: " + err.message)
    } finally {
      setPreviewsLoading(false)
    }
  }

  // Generate final post with selected template
  const handleSelectTemplate = async () => {
    if (!selectedTemplate) {
      toast.error("Please select a template first")
      return
    }
    setActionLoading("generate")
    try {
      const result = await api.jobs.generate(id, selectedTemplate)
      setJob(result.job)
      toast.success("Poster & text generated with selected template!")
    } catch (err: any) {
      toast.error(err.message)
    } finally {
      setActionLoading("")
    }
  }

  const handleApprove = async () => {
    setActionLoading("approve")
    try {
      const updated = await api.jobs.approve(id, "HR Admin")
      setJob(updated)
      toast.success("Job approved!")
    } catch (err: any) {
      toast.error(err.message)
    } finally {
      setActionLoading("")
    }
  }

  const handleReject = async () => {
    setActionLoading("reject")
    try {
      const updated = await api.jobs.reject(id)
      setJob(updated)
      toast.success("Job rejected")
    } catch (err: any) {
      toast.error(err.message)
    } finally {
      setActionLoading("")
    }
  }

  const handlePost = async () => {
    const groupJid = prompt("Enter WhatsApp Group JID (e.g. 120363XXXXX@g.us):")
    if (!groupJid) return
    setActionLoading("post")
    try {
      await api.jobs.post(id, ["WHATSAPP"], [groupJid])
      await fetchJob()
      toast.success("Posted to WhatsApp!")
    } catch (err: any) {
      toast.error(err.message)
    } finally {
      setActionLoading("")
    }
  }

  const handleDownloadImage = async () => {
    const url = api.jobs.imageUrl(id)
    const res = await fetch(url)
    const blob = await res.blob()
    const a = document.createElement("a")
    a.href = URL.createObjectURL(blob)
    a.download = `${job?.title.replace(/\s+/g, "_")}_poster.png`
    a.click()
  }

  const copyText = (text: string, label: string) => {
    navigator.clipboard.writeText(text)
    toast.success(`${label} copied!`)
  }

  if (loading) return (
    <div className="flex items-center justify-center min-h-[400px]">
      <div className="text-gray-400 text-lg">Loading...</div>
    </div>
  )
  if (!job) return <div className="text-center py-12 text-red-500">Job not found</div>

  return (
    <div className="max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex justify-between items-start mb-8">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-3xl font-bold text-gray-900">{job.title}</h1>
            <Badge className={statusColors[job.status]}>{job.status}</Badge>
          </div>
          <p className="text-gray-500">{job.companyName} • {job.location} • {job.jobType.replace("_", " ")}</p>
        </div>
        <Button variant="outline" onClick={() => router.back()} className="shrink-0">← Back</Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* LEFT COLUMN */}
        <div className="space-y-6">
          {/* Job Details */}
          <Card>
            <CardHeader><CardTitle className="text-lg">📋 Job Details</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-gray-50 rounded-lg p-3">
                  <p className="text-xs text-gray-500 uppercase tracking-wide font-semibold mb-1">Experience</p>
                  <p className="font-bold text-gray-900">{job.experienceMin}–{job.experienceMax} years</p>
                </div>
                {job.salaryRange && (
                  <div className="bg-gray-50 rounded-lg p-3">
                    <p className="text-xs text-gray-500 uppercase tracking-wide font-semibold mb-1">Salary</p>
                    <p className="font-bold text-gray-900">{job.salaryRange}</p>
                  </div>
                )}
                <div className="bg-gray-50 rounded-lg p-3">
                  <p className="text-xs text-gray-500 uppercase tracking-wide font-semibold mb-1">Requested By</p>
                  <p className="font-bold text-gray-900">{job.requestedBy}</p>
                </div>
                <div className="bg-gray-50 rounded-lg p-3">
                  <p className="text-xs text-gray-500 uppercase tracking-wide font-semibold mb-1">Job Type</p>
                  <p className="font-bold text-gray-900">{job.jobType.replace("_", " ")}</p>
                </div>
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wide font-semibold mb-2">Skills</p>
                <div className="flex gap-2 flex-wrap">
                  {job.skills.map((s) => <Badge key={s} variant="outline" className="text-sm">{s}</Badge>)}
                </div>
              </div>
              <Separator />
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wide font-semibold mb-2">Description</p>
                <p className="text-sm text-gray-700 leading-relaxed">{job.description}</p>
              </div>
              {(job.contactPhone || job.contactEmail) && (
                <>
                  <Separator />
                  <div>
                    <p className="text-xs text-gray-500 uppercase tracking-wide font-semibold mb-2">Contact</p>
                    {job.contactPhone && <p className="text-sm text-gray-700">📞 {job.contactPhone}</p>}
                    {job.contactEmail && <p className="text-sm text-gray-700">✉️ {job.contactEmail}</p>}
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Actions */}
          <Card>
            <CardHeader><CardTitle className="text-lg">⚡ Actions</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {job.status === "GENERATED" && (
                <>
                  <div className="flex gap-3">
                    <Button onClick={handleApprove} disabled={!!actionLoading} className="flex-1 h-11 bg-green-600 hover:bg-green-700">
                      {actionLoading === "approve" ? "..." : "✅ Approve"}
                    </Button>
                    <Button onClick={handleReject} disabled={!!actionLoading} variant="destructive" className="flex-1 h-11">
                      {actionLoading === "reject" ? "..." : "❌ Reject"}
                    </Button>
                  </div>
                  <Button onClick={loadPreviews} disabled={previewsLoading} variant="outline" className="w-full h-11">
                    {previewsLoading ? "Regenerating..." : "🔄 Regenerate with Different Template"}
                  </Button>
                </>
              )}
              {job.status === "APPROVED" && (
                <Button onClick={handlePost} disabled={actionLoading === "post"} className="w-full h-11 bg-purple-600 hover:bg-purple-700">
                  {actionLoading === "post" ? "Posting..." : "🚀 Post to WhatsApp"}
                </Button>
              )}
              {job.status === "POSTED" && (
                <div className="flex items-center justify-center gap-2 py-3 bg-green-50 rounded-lg">
                  <span className="text-green-600 font-semibold">✅ Successfully Posted!</span>
                </div>
              )}
              {job.status === "REJECTED" && (
                <div className="flex items-center justify-center gap-2 py-3 bg-red-50 rounded-lg">
                  <span className="text-red-500 font-semibold">❌ Job Rejected</span>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* RIGHT COLUMN */}
        <div className="space-y-6">
          {/* Template Selection (DRAFT state) - auto loads */}
          {(job.status === "DRAFT" || (job.status === "GENERATED" && templatePreviews.length > 0)) && (
            <Card className="border-2 border-indigo-200">
              <CardHeader>
                <CardTitle className="text-lg">🎨 Choose a Template</CardTitle>
                <p className="text-sm text-gray-500">Select your preferred design, then confirm</p>
              </CardHeader>
              <CardContent>
                {previewsLoading ? (
                  <div className="text-center py-16">
                    <div className="text-4xl mb-4 animate-pulse">🎨</div>
                    <p className="text-gray-500 font-medium">Generating all template previews...</p>
                    <p className="text-gray-400 text-sm mt-1">This may take 15-30 seconds</p>
                  </div>
                ) : templatePreviews.length > 0 ? (
                  <>
                    <div className="grid grid-cols-1 gap-4">
                      {templatePreviews.map((tp) => (
                        <div
                          key={tp.templateId}
                          onClick={() => setSelectedTemplate(tp.templateId)}
                          className={`cursor-pointer rounded-xl overflow-hidden transition-all ${selectedTemplate === tp.templateId
                              ? "ring-4 ring-indigo-400 shadow-lg"
                              : "border border-gray-200 hover:border-gray-400 hover:shadow-md"
                            }`}
                        >
                          <img
                            src={api.jobs.templateImageUrl(id, tp.imagePath)}
                            alt={tp.templateName}
                            className="w-full"
                          />
                          <div className={`p-3 flex items-center justify-between ${selectedTemplate === tp.templateId ? "bg-indigo-50" : "bg-white"
                            }`}>
                            <span className="font-semibold">{tp.templateName}</span>
                            {selectedTemplate === tp.templateId && (
                              <span className="text-indigo-600 font-bold">✓ Selected</span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                    <Button
                      onClick={handleSelectTemplate}
                      disabled={!selectedTemplate || actionLoading === "generate"}
                      className="w-full h-12 mt-6 bg-indigo-600 hover:bg-indigo-700 text-lg"
                    >
                      {actionLoading === "generate" ? "Generating final post..." : "🚀 Use This Template & Generate"}
                    </Button>
                  </>
                ) : (
                  <div className="text-center py-8">
                    <p className="text-gray-400">Failed to load previews</p>
                    <Button onClick={loadPreviews} variant="outline" className="mt-3">Retry</Button>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Generated poster (after template selection) */}
          {job.generatedAt && (
            <>
              <Card>
                <CardHeader>
                  <div className="flex justify-between items-center">
                    <CardTitle className="text-lg">📸 Final Poster</CardTitle>
                    <Button variant="outline" size="sm" onClick={handleDownloadImage}>⬇️ Download</Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <img src={api.jobs.imageUrl(id)} alt="Job Poster" className="w-full rounded-xl border shadow-sm" />
                </CardContent>
              </Card>

              {(job.linkedinText || job.whatsappText) && (
                <Card>
                  <CardHeader>
                    <div className="flex justify-between items-center">
                      <CardTitle className="text-lg">📝 Generated Text</CardTitle>
                      <div className="flex rounded-lg overflow-hidden border">
                        <button
                          onClick={() => setActiveTab("linkedin")}
                          className={`px-4 py-2 text-sm font-medium transition-colors ${activeTab === "linkedin" ? "bg-blue-600 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}
                        >📘 LinkedIn</button>
                        <button
                          onClick={() => setActiveTab("whatsapp")}
                          className={`px-4 py-2 text-sm font-medium transition-colors ${activeTab === "whatsapp" ? "bg-green-600 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}
                        >💬 WhatsApp</button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {activeTab === "linkedin" && job.linkedinText && (
                      <div>
                        <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 max-h-64 overflow-y-auto">
                          <p className="text-sm text-gray-800 whitespace-pre-wrap leading-relaxed">{job.linkedinText}</p>
                        </div>
                        <Button variant="outline" className="mt-3 w-full border-blue-200 text-blue-700 hover:bg-blue-50" onClick={() => copyText(job.linkedinText!, "LinkedIn text")}>
                          📋 Copy LinkedIn Text
                        </Button>
                      </div>
                    )}
                    {activeTab === "whatsapp" && job.whatsappText && (
                      <div>
                        <div className="bg-green-50 border border-green-100 rounded-xl p-4 max-h-64 overflow-y-auto">
                          <p className="text-sm text-gray-800 whitespace-pre-wrap leading-relaxed">{job.whatsappText}</p>
                        </div>
                        <Button variant="outline" className="mt-3 w-full border-green-200 text-green-700 hover:bg-green-50" onClick={() => copyText(job.whatsappText!, "WhatsApp text")}>
                          📋 Copy WhatsApp Text
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </div>
      </div>

      {/* CANDIDATES SECTION — full width below the grid */}
      <div className="mt-8">
        <Card>
          <CardHeader>
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-3">
                <CardTitle className="text-lg">👤 Matching Candidates</CardTitle>
                {matchedCandidates.length > 0 && (
                  <Badge className="bg-indigo-100 text-indigo-700">{matchedCandidates.length} matched</Badge>
                )}
              </div>
              <div className="flex gap-3">
                {matchedCandidates.length > 0 && (
                  <Button variant="outline" size="sm" onClick={() => setShowCandidates(!showCandidates)}>
                    {showCandidates ? "Hide" : "Show"}
                  </Button>
                )}
                <Button
                  onClick={handleShortlist}
                  disabled={shortlistLoading}
                  className="bg-indigo-600 hover:bg-indigo-700"
                >
                  {shortlistLoading ? "Scoring..." : "🔍 Find Matching Candidates"}
                </Button>
              </div>
            </div>
            {shortlistLoading && (
              <p className="text-sm text-gray-500 mt-2 animate-pulse">
                AI is scoring all candidates against this job requirement... This may take 30-60 seconds.
              </p>
            )}
          </CardHeader>
          {(showCandidates || matchedCandidates.length <= 5) && matchedCandidates.length > 0 && (
            <CardContent>
              <div className="space-y-3">
                {matchedCandidates.map((c, i) => (
                  <Link key={c.id} href={`/candidates/${c.id}`} className="block">
                    <div className="flex items-center gap-4 p-4 rounded-xl border hover:bg-gray-50 transition-colors cursor-pointer">
                      {/* Rank */}
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${i === 0 ? 'bg-yellow-100 text-yellow-700' : i === 1 ? 'bg-gray-200 text-gray-700' : i === 2 ? 'bg-orange-100 text-orange-700' : 'bg-gray-100 text-gray-500'
                        }`}>
                        {i + 1}
                      </div>

                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-gray-900">{c.fullName}</p>
                        <p className="text-sm text-gray-500">{c.currentRole || 'No role'} • {c.email || c.phone || '—'}</p>
                      </div>

                      {/* Skills */}
                      <div className="hidden md:flex gap-1 flex-wrap max-w-[200px]">
                        {c.skills.slice(0, 3).map((s) => (
                          <span key={s} className="text-[11px] bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">{s}</span>
                        ))}
                      </div>

                      {/* Score */}
                      {c.aiScore != null && (
                        <div className="flex items-center gap-2 min-w-[80px]">
                          <div className="w-16 h-2.5 bg-gray-200 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${c.aiScore >= 70 ? 'bg-green-500' : c.aiScore >= 40 ? 'bg-yellow-500' : 'bg-red-500'}`}
                              style={{ width: `${c.aiScore}%` }}
                            />
                          </div>
                          <span className={`text-sm font-bold ${c.aiScore >= 70 ? 'text-green-600' : c.aiScore >= 40 ? 'text-yellow-600' : 'text-red-600'
                            }`}>{c.aiScore}</span>
                        </div>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            </CardContent>
          )}
        </Card>
      </div>
    </div>
  )
}
