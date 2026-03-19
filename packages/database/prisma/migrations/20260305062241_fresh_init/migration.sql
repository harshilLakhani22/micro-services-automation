-- CreateEnum
CREATE TYPE "Source" AS ENUM ('LINKEDIN', 'WHATSAPP', 'MANUAL');

-- CreateEnum
CREATE TYPE "ChatType" AS ENUM ('PERSONAL', 'GROUP');

-- CreateEnum
CREATE TYPE "Status" AS ENUM ('NEW', 'HR_REVIEW', 'TL_REVIEW', 'SELECTED', 'REJECTED');

-- CreateEnum
CREATE TYPE "ApprovalStatus" AS ENUM ('DRAFT', 'PENDING', 'GENERATED', 'APPROVED', 'REJECTED', 'POSTED');

-- CreateEnum
CREATE TYPE "JobType" AS ENUM ('FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERNSHIP');

-- CreateEnum
CREATE TYPE "Platform" AS ENUM ('LINKEDIN', 'WHATSAPP', 'INDEED', 'NAUKRI', 'APNA');

-- CreateEnum
CREATE TYPE "PostingStatus" AS ENUM ('PENDING', 'POSTED', 'FAILED');

-- CreateTable
CREATE TABLE "Candidate" (
    "id" TEXT NOT NULL,
    "source" "Source" NOT NULL,
    "rawFileUrl" TEXT,
    "fullName" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "location" TEXT,
    "experienceYears" DOUBLE PRECISION,
    "currentRole" TEXT,
    "skills" TEXT[],
    "workExperience" JSONB,
    "education" JSONB,
    "languages" TEXT[],
    "summary" TEXT,
    "aiSummary" TEXT,
    "waPhone" TEXT,
    "waChatType" "ChatType",
    "waChatId" TEXT,
    "linkedinUrl" TEXT,
    "aiScore" DOUBLE PRECISION,
    "status" "Status" NOT NULL DEFAULT 'NEW',
    "jobRequirementId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Candidate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobRequirement" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "skills" TEXT[],
    "experienceMin" INTEGER NOT NULL DEFAULT 0,
    "experienceMax" INTEGER NOT NULL DEFAULT 0,
    "experience" INTEGER NOT NULL DEFAULT 0,
    "location" TEXT,
    "budget" TEXT,
    "salaryRange" TEXT,
    "jobType" "JobType" NOT NULL DEFAULT 'FULL_TIME',
    "companyName" TEXT NOT NULL DEFAULT 'Company',
    "contactPhone" TEXT,
    "contactEmail" TEXT,
    "logoPath" TEXT,
    "status" "ApprovalStatus" NOT NULL DEFAULT 'DRAFT',
    "requestedBy" TEXT NOT NULL,
    "approvedBy" TEXT,
    "generatedImage" TEXT,
    "generatedImageUrl" TEXT,
    "linkedinText" TEXT,
    "whatsappText" TEXT,
    "generatedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "JobRequirement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobPosting" (
    "id" TEXT NOT NULL,
    "jobRequirementId" TEXT NOT NULL,
    "platform" "Platform" NOT NULL,
    "platformPostId" TEXT,
    "status" "PostingStatus" NOT NULL DEFAULT 'PENDING',
    "postedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JobPosting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RejectedFile" (
    "id" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "senderNumber" TEXT NOT NULL,
    "chatId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RejectedFile_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Candidate_email_idx" ON "Candidate"("email");

-- CreateIndex
CREATE INDEX "Candidate_waPhone_idx" ON "Candidate"("waPhone");

-- CreateIndex
CREATE INDEX "Candidate_status_idx" ON "Candidate"("status");

-- CreateIndex
CREATE INDEX "Candidate_source_idx" ON "Candidate"("source");

-- AddForeignKey
ALTER TABLE "Candidate" ADD CONSTRAINT "Candidate_jobRequirementId_fkey" FOREIGN KEY ("jobRequirementId") REFERENCES "JobRequirement"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobPosting" ADD CONSTRAINT "JobPosting_jobRequirementId_fkey" FOREIGN KEY ("jobRequirementId") REFERENCES "JobRequirement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
