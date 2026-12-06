export type ApplicationStatus =
  | 'Draft'
  | 'OutreachSent'
  | 'AwaitingResponse'
  | 'Replied'
  | 'ReferralConfirmed'
  | 'Applied'
  | 'Assessment'
  | 'Interview'
  | 'Offer'
  | 'Rejected'
  | 'Withdrawn'
  | 'Closed';

export const APPLICATION_STATUSES: ApplicationStatus[] = [
  'Draft',
  'OutreachSent',
  'AwaitingResponse',
  'Replied',
  'ReferralConfirmed',
  'Applied',
  'Assessment',
  'Interview',
  'Offer',
  'Rejected',
  'Withdrawn',
  'Closed',
];

export type ContactRelationshipType =
  | 'Employee'
  | 'Recruiter'
  | 'HiringManager'
  | 'HR'
  | 'ReferralContact'
  | 'Other';

export type ContactOutreachStatus =
  | 'NotContacted'
  | 'Drafted'
  | 'EmailSent'
  | 'AwaitingReply'
  | 'Replied'
  | 'Referred'
  | 'Declined'
  | 'NoResponse'
  | 'Bounced';

export type JobSourceMethod = 'Manual' | 'JobUrl' | 'JobId';
export type WorkMode = 'Unknown' | 'Remote' | 'Hybrid' | 'Onsite';
export type EmploymentType = 'FullTime' | 'PartTime' | 'Contract' | 'Internship' | 'Freelance';
export type EmailDirection = 'Outgoing' | 'Incoming';
export type EmailThreadStatus = 'Active' | 'AwaitingReply' | 'Replied' | 'Closed' | 'Unmatched' | 'Bounced';
export type EmailType =
  | 'ReferralRequest'
  | 'ColdOutreach'
  | 'RecruiterOutreach'
  | 'EmployeeReferralRequest'
  | 'FollowUp'
  | 'ThankYou'
  | 'ApplicationStatusInquiry';
export type EmailTone = 'Professional' | 'Warm' | 'Concise' | 'Enthusiastic' | 'Formal';
export type FollowUpStatus = 'Pending' | 'Snoozed' | 'Completed' | 'Cancelled' | 'PausedForReview';

export interface PagedResult<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface UserSummary {
  id: string;
  email: string;
  fullName: string;
  onboardingCompleted: boolean;
}

export interface AuthResponse {
  accessToken: string;
  expiresAt: string;
  user: UserSummary;
}

export interface UserProfile {
  id: string;
  userId: string;
  fullName: string;
  headline: string;
  currentDesignation: string;
  totalExperienceYears: number;
  currentCompany: string;
  technicalSkills: string[];
  preferredRoles: string[];
  preferredLocations: string[];
  contactEmail: string;
  linkedInUrl?: string | null;
  portfolioUrl?: string | null;
  defaultFollowUpIntervalDays: number;
  timeZoneId: string;
  onboardingCompleted: boolean;
}

export interface ResumeVersion {
  id: string;
  resumeId: string;
  versionNumber: number;
  fileName: string;
  contentType: string;
  fileSizeBytes: number;
  extractedText: string;
  extractedSkills: string[];
  extractedSummary?: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface ParsedProfileSuggestion {
  fullName?: string | null;
  contactEmail?: string | null;
  headline?: string | null;
  currentDesignation?: string | null;
  currentCompany?: string | null;
  totalExperienceYears?: number | null;
  technicalSkills: string[];
  preferredRoles: string[];
  preferredLocations: string[];
  linkedInUrl?: string | null;
  portfolioUrl?: string | null;
}

export interface TemporaryResumeDto {
  tempResumeId: string;
  baseResumeVersionId: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  expiresAt: string;
}

export interface TailorResumeResponse {
  baseResumeVersionId: string;
  fileName: string;
  jobTitle: string;
  companyName: string;
  originalSummary: string;
  tailoredSummary: string;
  originalText: string;
  tailoredText: string;
  originalSkills: string[];
  highlightedSkills: string[];
  changesSummary: string[];
  modelUsed: string;
}

export interface Resume {
  id: string;
  title: string;
  isDefault: boolean;
  createdAt: string;
  versions: ResumeVersion[];
  suggestedProfile?: ParsedProfileSuggestion | null;
}

export interface Job {
  id: string;
  companyId: string;
  companyName: string;
  title: string;
  externalJobId?: string | null;
  jobPlatform?: string | null;
  jobUrl?: string | null;
  careersUrl?: string | null;
  description: string;
  requiredSkills: string[];
  experienceRequirement?: string | null;
  location?: string | null;
  workMode: WorkMode;
  employmentType: EmploymentType;
  salaryRange?: string | null;
  applicationDeadline?: string | null;
  personalNotes?: string | null;
  sourceMethod: JobSourceMethod;
  applicationCount: number;
  primaryApplicationId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DiscoveredJob {
  externalId: string;
  source: string;
  companyName: string;
  title: string;
  jobUrl: string;
  description: string;
  tags: string[];
  location?: string | null;
  workMode: WorkMode;
  employmentType: EmploymentType;
  salaryRange?: string | null;
  publishedAt?: string | null;
}

export interface DiscoverJobsResponse {
  jobs: DiscoveredJob[];
  activeSources: string[];
  linkedInIndeedNaukriApiConfigured: boolean;
}

export interface DiscoveredContact {
  name: string;
  email: string;
  role: string;
  roleCategory: string;
  companyName: string;
  source: string;
  verificationStatus: string;
  linkedInUrl?: string | null;
  emailIsPatternSuggestion: boolean;
  alternativeEmails: string[];
}

export interface FailedCapturedProfile {
  name: string;
  role: string;
  roleCategory: string;
  companyName: string;
  linkedInUrl?: string | null;
  testedEmail?: string | null;
  failureReason: string;
  rawHeadline?: string | null;
}

export interface DiscoverContactsResponse {
  companyName: string;
  resolvedDomain?: string | null;
  hasValidMxRecords: boolean;
  contacts: DiscoveredContact[];
  sourcesChecked: string[];
  detectedPattern?: string | null;
  patternSource?: string | null;
  smtpStatus?: string | null;
  failedContacts?: FailedCapturedProfile[] | null;
}

export interface ResolveDomainResponse {
  companyName: string;
  resolvedDomain?: string | null;
  websiteUrl?: string | null;
  hasValidMxRecords: boolean;
  domainSource: string;
  foundEmails: string[];
  pagesChecked: string[];
}

export interface CreateJobPayload {
  companyName: string;
  title: string;
  externalJobId?: string;
  jobPlatform?: string;
  jobUrl?: string;
  careersUrl?: string;
  description: string;
  requiredSkills?: string[];
  experienceRequirement?: string;
  location?: string;
  workMode: WorkMode;
  employmentType: EmploymentType;
  salaryRange?: string;
  applicationDeadline?: string | null;
  personalNotes?: string;
  sourceMethod: JobSourceMethod;
  createApplicationAutomatically?: boolean;
}

export interface ImportJobResponse {
  succeeded: boolean;
  message?: string | null;
  createdJob?: Job | null;
  extractedDraft?: CreateJobPayload | null;
  requiresManualReview: boolean;
}

export interface ApplicationSummary {
  id: string;
  jobId: string;
  jobTitle: string;
  companyName: string;
  externalJobId?: string | null;
  location?: string | null;
  workMode: WorkMode;
  status: ApplicationStatus;
  appliedAt?: string | null;
  lastActivityAt: string;
  nextFollowUpAt?: string | null;
  notes?: string | null;
  contactCount: number;
  threadCount: number;
  pendingFollowUpCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Contact {
  id: string;
  name: string;
  email: string;
  companyName: string;
  designation?: string | null;
  linkedInUrl?: string | null;
  contactSource?: string | null;
  relationshipType: ContactRelationshipType;
  notes?: string | null;
  linkedApplicationCount: number;
  createdAt: string;
  probeGroupId?: string;
}

export interface ApplicationContact {
  id: string;
  applicationId: string;
  contactId: string;
  contactName: string;
  contactEmail: string;
  designation?: string | null;
  companyName: string;
  relationshipType: ContactRelationshipType;
  outreachStatus: ContactOutreachStatus;
  lastContactedAt?: string | null;
  lastRepliedAt?: string | null;
  notes?: string | null;
}

export interface ApplicationStatusHistory {
  id: string;
  fromStatus?: ApplicationStatus | null;
  toStatus: ApplicationStatus;
  reason?: string | null;
  changedAt: string;
}

export interface EmailAccount {
  id: string;
  provider: 'Gmail' | 'Outlook';
  emailAddress: string;
  displayName?: string | null;
  syncStatus: string;
  lastSyncedAt?: string | null;
  lastSyncError?: string | null;
  isActive: boolean;
  canTrashBounces?: boolean;
}

export interface EmailThreadSummary {
  id: string;
  emailAccountId: string;
  accountEmail: string;
  applicationId?: string | null;
  jobId?: string | null;
  jobTitle?: string | null;
  companyName?: string | null;
  contactId?: string | null;
  contactName?: string | null;
  contactEmail?: string | null;
  providerThreadId: string;
  subject: string;
  status: EmailThreadStatus;
  isImportant: boolean;
  isUnmatched: boolean;
  lastMessageAt: string;
  messageCount: number;
  lastMessageSnippet?: string | null;
}

export interface EmailAttachment {
  id: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  providerAttachmentId?: string | null;
}

export interface EmailMessage {
  id: string;
  providerMessageId: string;
  direction: EmailDirection;
  fromEmail: string;
  fromName?: string | null;
  toEmail: string;
  toName?: string | null;
  subject: string;
  bodyText: string;
  bodyHtml?: string | null;
  sentAt: string;
  providerStatus: string;
  hasAttachments: boolean;
  attachments: EmailAttachment[];
}

export interface EmailThreadDetail {
  summary: EmailThreadSummary;
  internalNotes?: string | null;
  externalGmailUrl?: string | null;
  messages: EmailMessage[];
}

export interface FollowUp {
  id: string;
  applicationId: string;
  jobTitle: string;
  companyName: string;
  contactId?: string | null;
  contactName?: string | null;
  contactEmail?: string | null;
  emailThreadId?: string | null;
  title: string;
  notes?: string | null;
  dueAt: string;
  snoozedUntil?: string | null;
  status: FollowUpStatus;
  isOverdue: boolean;
  isAutoPausedOnReply: boolean;
  completedAt?: string | null;
}

export interface Note {
  id: string;
  content: string;
  createdAt: string;
}

export interface ApplicationDetail {
  summary: ApplicationSummary;
  job: Job;
  contacts: ApplicationContact[];
  statusHistory: ApplicationStatusHistory[];
  emailThreads: EmailThreadSummary[];
  followUps: FollowUp[];
  notes: Note[];
}

export interface GenerateEmailResponse {
  generationId: string;
  subject: string;
  body: string;
  modelUsed: string;
  highlightedSkills: string[];
  usedFallbackTemplate: boolean;
}

export interface AnalyzeJobResponse {
  extractedSkills: string[];
  matchingSkills: string[];
  missingSkills: string[];
  matchScorePercent: number;
  summary: string;
  suggestedOutreachAngles: string[];
}

export interface DashboardSummary {
  totalTrackedJobs: number;
  totalApplications: number;
  referralEmailsSent: number;
  repliesReceived: number;
  responsePercentage: number;
  pendingResponses: number;
  followUpsDue: number;
  referralsConfirmed: number;
  interviews: number;
  offers: number;
  statusDistribution: { status: ApplicationStatus; label: string; count: number }[];
  monthlyOutreachActivity: { month: string; emailsSent: number; repliesReceived: number; applicationsCreated: number }[];
  responseRateTrends: { period: string; responseRatePercent: number; sent: number; replied: number }[];
  upcomingFollowUps: FollowUp[];
  recentlyUpdatedApplications: ApplicationSummary[];
  recentEmailConversations: EmailThreadSummary[];
}

export interface OutreachAnalytics {
  totalOutreachSent: number;
  responseRatePercent: number;
  referralConversionRatePercent: number;
  applicationConversionRatePercent: number;
  interviewConversionRatePercent: number;
  offerConversionRatePercent: number;
  companyWiseActivity: {
    companyName: string;
    jobsCount: number;
    applicationsCount: number;
    emailsSent: number;
    repliesReceived: number;
    interviews: number;
  }[];
  jobSourceAnalysis: { sourceMethod: string; label: string; count: number }[];
  contactResponseStats: {
    relationshipType: string;
    label: string;
    contacted: number;
    replied: number;
    responseRatePercent: number;
  }[];
  monthlyPerformance: { month: string; emailsSent: number; repliesReceived: number; applicationsCreated: number }[];
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  entityType?: string | null;
  entityId?: string | null;
  isRead: boolean;
  createdAt: string;
}
