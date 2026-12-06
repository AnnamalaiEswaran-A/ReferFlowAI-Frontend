import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client';
import type {
  AnalyzeJobResponse,
  ApplicationContact,
  ApplicationDetail,
  ApplicationStatus,
  ApplicationSummary,
  Contact,
  ContactOutreachStatus,
  ContactRelationshipType,
  CreateJobPayload,
  DashboardSummary,
  DiscoverJobsResponse,
  EmailAccount,
  EmailThreadDetail,
  EmailThreadSummary,
  EmailTone,
  EmailType,
  FollowUp,
  FollowUpStatus,
  GenerateEmailResponse,
  ImportJobResponse,
  Job,
  NotificationItem,
  OutreachAnalytics,
  PagedResult,
  Resume,
  UserProfile,
} from '@/types/api';

export function useDashboard(from?: string, to?: string) {
  const params = new URLSearchParams();
  if (from) params.set('from', from);
  if (to) params.set('to', to);
  const qs = params.toString();
  return useQuery({
    queryKey: ['dashboard', from, to],
    queryFn: () => api.get<DashboardSummary>(`/api/analytics/dashboard${qs ? `?${qs}` : ''}`),
  });
}

export function useOutreachAnalytics(filters: { from?: string; to?: string; company?: string; role?: string; status?: string }) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([k, v]) => {
    if (v) params.set(k, v);
  });
  const qs = params.toString();
  return useQuery({
    queryKey: ['analytics', filters],
    queryFn: () => api.get<OutreachAnalytics>(`/api/analytics/outreach${qs ? `?${qs}` : ''}`),
  });
}

export function useProfile() {
  return useQuery({
    queryKey: ['profile'],
    queryFn: () => api.get<UserProfile>('/api/profile'),
  });
}

export function useUpdateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: Omit<UserProfile, 'id' | 'userId'>) => api.put<UserProfile>('/api/profile', payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['profile'] });
    },
  });
}

export function useResumes() {
  return useQuery({
    queryKey: ['resumes'],
    queryFn: () => api.get<Resume[]>('/api/resumes'),
  });
}

export function useJobs(query: { search?: string; company?: string; workMode?: string; page?: number; pageSize?: number }) {
  const params = new URLSearchParams();
  if (query.search) params.set('search', query.search);
  if (query.company) params.set('company', query.company);
  if (query.workMode) params.set('workMode', query.workMode);
  params.set('page', String(query.page ?? 1));
  params.set('pageSize', String(query.pageSize ?? 20));
  return useQuery({
    queryKey: ['jobs', query],
    queryFn: () => api.get<PagedResult<Job>>(`/api/jobs?${params.toString()}`),
  });
}

export function useJob(id?: string) {
  return useQuery({
    queryKey: ['job', id],
    queryFn: () => api.get<Job>(`/api/jobs/${id}`),
    enabled: Boolean(id),
  });
}

export function useDiscoverWebJobs(
  params: { query: string; location?: string; portal?: string; remoteOnly?: boolean },
  enabled: boolean
) {
  const qs = new URLSearchParams();
  if (params.query) qs.set('query', params.query);
  if (params.location) qs.set('location', params.location);
  if (params.portal) qs.set('portal', params.portal);
  if (params.remoteOnly) qs.set('remoteOnly', 'true');
  return useQuery({
    queryKey: ['discover-jobs', params],
    queryFn: () => api.get<DiscoverJobsResponse>(`/api/jobs/discover?${qs.toString()}`),
    enabled,
    staleTime: 60_000,
  });
}

export function useCreateJob() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateJobPayload) => api.post<Job>('/api/jobs', payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['jobs'] });
      qc.invalidateQueries({ queryKey: ['applications'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useImportJob() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      method: 'JobUrl' | 'JobId';
      jobUrl?: string;
      externalJobId?: string;
      jobPlatform?: string;
      careersUrl?: string;
      autoSaveIfExtracted?: boolean;
    }) => api.post<ImportJobResponse>('/api/jobs/import', payload),
    onSuccess: (res) => {
      if (res.createdJob) {
        qc.invalidateQueries({ queryKey: ['jobs'] });
        qc.invalidateQueries({ queryKey: ['applications'] });
      }
    },
  });
}

export function useDeleteJob() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.del(`/api/jobs/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['jobs'] });
      qc.invalidateQueries({ queryKey: ['applications'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useApplications(query: { search?: string; status?: string; company?: string; sortBy?: string; sortDesc?: boolean; page?: number; pageSize?: number }) {
  const params = new URLSearchParams();
  if (query.search) params.set('search', query.search);
  if (query.status) params.set('status', query.status);
  if (query.company) params.set('company', query.company);
  if (query.sortBy) params.set('sortBy', query.sortBy);
  if (query.sortDesc !== undefined) params.set('sortDesc', String(query.sortDesc));
  params.set('page', String(query.page ?? 1));
  params.set('pageSize', String(query.pageSize ?? 50));
  return useQuery({
    queryKey: ['applications', query],
    queryFn: () => api.get<PagedResult<ApplicationSummary>>(`/api/applications?${params.toString()}`),
  });
}

export function useApplicationDetail(id?: string) {
  return useQuery({
    queryKey: ['application', id],
    queryFn: () => api.get<ApplicationDetail>(`/api/applications/${id}`),
    enabled: Boolean(id),
  });
}

export function useUpdateApplicationStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status, reason }: { id: string; status: ApplicationStatus; reason?: string }) =>
      api.put<ApplicationSummary>(`/api/applications/${id}/status`, { status, reason }),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['applications'] });
      qc.invalidateQueries({ queryKey: ['application', vars.id] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useContacts(query: { search?: string; company?: string; relationshipType?: string; page?: number; pageSize?: number }) {
  const params = new URLSearchParams();
  if (query.search) params.set('search', query.search);
  if (query.company) params.set('company', query.company);
  if (query.relationshipType) params.set('relationshipType', query.relationshipType);
  params.set('page', String(query.page ?? 1));
  params.set('pageSize', String(query.pageSize ?? 50));
  return useQuery({
    queryKey: ['contacts', query],
    queryFn: () => api.get<PagedResult<Contact>>(`/api/contacts?${params.toString()}`),
  });
}

export function useCreateContact() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      name: string;
      email: string;
      companyName: string;
      designation?: string;
      linkedInUrl?: string;
      contactSource?: string;
      relationshipType: ContactRelationshipType;
      notes?: string;
    }) => api.post<Contact>('/api/contacts', payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['contacts'] }),
  });
}

export function useAttachContact() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ applicationId, contactId, notes }: { applicationId: string; contactId: string; notes?: string }) =>
      api.post<ApplicationContact>(`/api/applications/${applicationId}/contacts`, { contactId, notes }),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['application', vars.applicationId] });
      qc.invalidateQueries({ queryKey: ['applications'] });
    },
  });
}

export function useUpdateApplicationContactStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ applicationId, contactId, outreachStatus }: { applicationId: string; contactId: string; outreachStatus: ContactOutreachStatus }) =>
      api.put<ApplicationContact>(`/api/applications/${applicationId}/contacts/${contactId}`, { outreachStatus }),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['application', vars.applicationId] });
    },
  });
}

export function useEmailAccounts() {
  return useQuery({
    queryKey: ['email-accounts'],
    queryFn: () => api.get<EmailAccount[]>('/api/email/accounts'),
  });
}

export function useEmailThreads(filter: { unmatchedOnly?: boolean; importantOnly?: boolean; bouncedOnly?: boolean; search?: string }) {
  const params = new URLSearchParams();
  if (filter.unmatchedOnly !== undefined) params.set('unmatchedOnly', String(filter.unmatchedOnly));
  if (filter.importantOnly !== undefined) params.set('importantOnly', String(filter.importantOnly));
  if (filter.bouncedOnly !== undefined) params.set('bouncedOnly', String(filter.bouncedOnly));
  if (filter.search) params.set('search', filter.search);
  return useQuery({
    queryKey: ['email-threads', filter],
    queryFn: () => api.get<PagedResult<EmailThreadSummary>>(`/api/email/threads?${params.toString()}`),
    refetchInterval: 45_000,
  });
}

export function useEmailThreadDetail(id?: string) {
  return useQuery({
    queryKey: ['email-thread', id],
    queryFn: () => api.get<EmailThreadDetail>(`/api/email/threads/${id}`),
    enabled: Boolean(id),
  });
}

export function useSendEmail() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      emailAccountId: string;
      applicationId: string;
      contactId: string;
      subject: string;
      bodyText: string;
      resumeVersionId?: string | null;
      attachResume?: boolean;
      createFollowUpReminder?: boolean;
      followUpAfterDays?: number;
      tempResumeId?: string | null;
      probeGroupId?: string | null;
    }) => api.post<EmailThreadDetail>('/api/email/send', payload),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['email-threads'] });
      qc.invalidateQueries({ queryKey: ['application', vars.applicationId] });
      qc.invalidateQueries({ queryKey: ['applications'] });
      qc.invalidateQueries({ queryKey: ['followups'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useReplyThread() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ threadId, bodyText }: { threadId: string; bodyText: string }) =>
      api.post<EmailThreadDetail>(`/api/email/threads/${threadId}/reply`, { bodyText }),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['email-thread', vars.threadId] });
      qc.invalidateQueries({ queryKey: ['email-threads'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useGenerateAiEmail() {
  return useMutation({
    mutationFn: (payload: {
      applicationId?: string;
      jobId?: string;
      contactId?: string;
      resumeVersionId?: string;
      emailType: EmailType;
      tone: EmailTone;
      sectionToRegenerate?: string;
      existingSubject?: string;
      existingBody?: string;
      customInstructions?: string;
    }) => api.post<GenerateEmailResponse>('/api/ai/generate-email', payload),
  });
}

export function useAnalyzeJob() {
  return useMutation({
    mutationFn: (payload: { jobId?: string; jobDescription?: string; resumeVersionId?: string }) =>
      api.post<AnalyzeJobResponse>('/api/ai/analyze-job', payload),
  });
}

export function useFollowUps(status?: FollowUpStatus, overdueOnly?: boolean) {
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  if (overdueOnly) params.set('overdueOnly', 'true');
  const qs = params.toString();
  return useQuery({
    queryKey: ['followups', status, overdueOnly],
    queryFn: () => api.get<FollowUp[]>(`/api/followups${qs ? `?${qs}` : ''}`),
  });
}

export function useNotifications() {
  return useQuery({
    queryKey: ['notifications'],
    queryFn: () => api.get<NotificationItem[]>('/api/notifications'),
  });
}
