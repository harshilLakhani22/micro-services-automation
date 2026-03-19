"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { api } from "@/lib/api"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { toast } from "sonner"

export default function CreateJob() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [skillInput, setSkillInput] = useState("")
  const [form, setForm] = useState({
    title: "",
    description: "",
    skills: [] as string[],
    experienceMin: 0,
    experienceMax: 0,
    location: "",
    salaryRange: "",
    jobType: "FULL_TIME",
    companyName: "",
    contactPhone: "",
    contactEmail: "",
    requestedBy: "",
  })

  const updateField = (field: string, value: string | number) => {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  const addSkill = () => {
    const skill = skillInput.trim()
    if (skill && !form.skills.includes(skill)) {
      setForm((prev) => ({ ...prev, skills: [...prev.skills, skill] }))
      setSkillInput("")
    }
  }

  const removeSkill = (skill: string) => {
    setForm((prev) => ({ ...prev, skills: prev.skills.filter((s) => s !== skill) }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.title || !form.description || !form.companyName || !form.requestedBy) {
      toast.error("Please fill in all required fields")
      return
    }
    setLoading(true)
    try {
      const job = await api.jobs.create(form)
      toast.success("Job created successfully!")
      router.push(`/jobs/${job.id}`)
    } catch (err: any) {
      toast.error(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">Create Job Posting</h1>

      <form onSubmit={handleSubmit}>
        <Card className="mb-6">
          <CardHeader><CardTitle>Basic Information</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="title">Job Title *</Label>
              <Input id="title" placeholder="e.g. React.js Developer" value={form.title} onChange={(e) => updateField("title", e.target.value)} />
            </div>
            <div>
              <Label htmlFor="companyName">Company Name *</Label>
              <Input id="companyName" placeholder="e.g. XYZ Tech Solutions" value={form.companyName} onChange={(e) => updateField("companyName", e.target.value)} />
            </div>
            <div>
              <Label htmlFor="description">Description *</Label>
              <Textarea id="description" placeholder="Job description..." rows={4} value={form.description} onChange={(e) => updateField("description", e.target.value)} />
            </div>
            <div>
              <Label>Job Type</Label>
              <Select value={form.jobType} onValueChange={(v) => updateField("jobType", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="FULL_TIME">Full Time</SelectItem>
                  <SelectItem value="PART_TIME">Part Time</SelectItem>
                  <SelectItem value="CONTRACT">Contract</SelectItem>
                  <SelectItem value="INTERNSHIP">Internship</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        <Card className="mb-6">
          <CardHeader><CardTitle>Requirements</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Min Experience (years)</Label>
                <Input type="number" min={0} value={form.experienceMin} onChange={(e) => updateField("experienceMin", parseInt(e.target.value) || 0)} />
              </div>
              <div>
                <Label>Max Experience (years)</Label>
                <Input type="number" min={0} value={form.experienceMax} onChange={(e) => updateField("experienceMax", parseInt(e.target.value) || 0)} />
              </div>
            </div>
            <div>
              <Label>Skills</Label>
              <div className="flex gap-2">
                <Input placeholder="Add a skill..." value={skillInput} onChange={(e) => setSkillInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addSkill() } }} />
                <Button type="button" variant="outline" onClick={addSkill}>Add</Button>
              </div>
              <div className="flex gap-2 mt-2 flex-wrap">
                {form.skills.map((skill) => (
                  <span key={skill} className="inline-flex items-center gap-1 bg-gray-100 px-3 py-1 rounded-full text-sm">
                    {skill}
                    <button type="button" onClick={() => removeSkill(skill)} className="text-gray-500 hover:text-red-500">×</button>
                  </span>
                ))}
              </div>
            </div>
            <div>
              <Label>Location</Label>
              <Input placeholder="e.g. Ahmedabad, Gujarat" value={form.location} onChange={(e) => updateField("location", e.target.value)} />
            </div>
            <div>
              <Label>Salary Range</Label>
              <Input placeholder="e.g. 5-8 LPA" value={form.salaryRange} onChange={(e) => updateField("salaryRange", e.target.value)} />
            </div>
          </CardContent>
        </Card>

        <Card className="mb-6">
          <CardHeader><CardTitle>Contact Information</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label>Requested By *</Label>
              <Input placeholder="Your name" value={form.requestedBy} onChange={(e) => updateField("requestedBy", e.target.value)} />
            </div>
            <div>
              <Label>Contact Phone</Label>
              <Input placeholder="+91 XXXXX XXXXX" value={form.contactPhone} onChange={(e) => updateField("contactPhone", e.target.value)} />
            </div>
            <div>
              <Label>Contact Email</Label>
              <Input type="email" placeholder="hr@company.com" value={form.contactEmail} onChange={(e) => updateField("contactEmail", e.target.value)} />
            </div>
          </CardContent>
        </Card>

        <div className="flex gap-4">
          <Button type="submit" disabled={loading} className="flex-1">
            {loading ? "Creating..." : "Create Job"}
          </Button>
          <Button type="button" variant="outline" onClick={() => router.back()}>Cancel</Button>
        </div>
      </form>
    </div>
  )
}
