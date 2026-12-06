import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Briefcase,
  ExternalLink,
  Globe,
  MapPin,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { api } from '@/api/client';
import {
  useAnalyzeJob,
  useCreateJob,
  useDeleteJob,
  useDiscoverWebJobs,
  useJob,
  useJobs,
  useUpdateApplicationStatus,
} from '@/api/hooks';
import { CreateJobModal } from '@/components/shared/CreateJobModal';
import { EmailComposerModal } from '@/components/shared/EmailComposerModal';
import { ReferralAgentModal } from '@/components/shared/ReferralAgentModal';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  Dialog,
  EmptyState,
  Input,
  Select,
} from '@/components/ui/Primitives';
import { useToast } from '@/contexts/AppContexts';
import { formatLocalDate, formatRelativeTime } from '@/lib/utils';
import type { Contact, DiscoveredJob, Job } from '@/types/api';

type ActionTarget =
  | { kind: 'web'; job: DiscoveredJob }
  | { kind: 'saved'; job: Job };

const GOOGLE_PORTAL_OPTIONS = ['LinkedIn', 'Naukri', 'Indeed', 'Greenhouse', 'Lever', 'Ashby', 'Wellfound', 'Glassdoor'] as const;
const DEFAULT_GOOGLE_PORTALS = ['LinkedIn', 'Naukri', 'Indeed', 'Greenhouse', 'Lever', 'Ashby'];
const API_PORTAL_OPTIONS = ['Remotive', 'Himalayas', 'RemoteOK', 'Arbeitnow', 'Jobicy'] as const;

export function JobsPage() {
  // Simple search state (placeholder + search button + Google Search vs External APIs radio + multi-select portals)
  const [webInput, setWebInput] = useState('');
  const [searchMode, setSearchMode] = useState<'google' | 'apis'>('google');
  const [selectedGooglePortals, setSelectedGooglePortals] = useState<string[]>(DEFAULT_GOOGLE_PORTALS);
  const [selectedApiPortals, setSelectedApiPortals] = useState<string[]>([...API_PORTAL_OPTIONS]);
  const [submittedApiQuery, setSubmittedApiQuery] = useState<string | null>(null);
  const [googleSearchMeta, setGoogleSearchMeta] = useState<{
    originalQuery: string;
    reframedQuery: string;
    googleSearchUrl: string;
  } | null>(null);
  const [googleJobs, setGoogleJobs] = useState<DiscoveredJob[]>([]);
  const [buildingGoogleQuery, setBuildingGoogleQuery] = useState(false);

  // Saved jobs filter state
  const [activeTab, setActiveTab] = useState<'discover' | 'saved'>('discover');
  const [savedSearch, setSavedSearch] = useState('');
  const [workMode, setWorkMode] = useState('');
  const [page, setPage] = useState(1);

  // Modals
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [actionTarget, setActionTarget] = useState<ActionTarget | null>(null);

  // Referral Agent -> Email Composer pipeline
  const [agentOpen, setAgentOpen] = useState(false);
  const [agentTarget, setAgentTarget] = useState<{
    companyName: string;
    jobTitle: string;
    jobId?: string;
    applicationId?: string;
  } | null>(null);
  const [composerAppId, setComposerAppId] = useState<string | undefined>(undefined);
  const [composerContacts, setComposerContacts] = useState<Contact[]>([]);
  const [composerOpen, setComposerOpen] = useState(false);
  const [busyAction, setBusyAction] = useState(false);

  const { data: discoverResp, isFetching: apiLoading, isError: webError } = useDiscoverWebJobs(
    { query: submittedApiQuery ?? '' },
    searchMode === 'apis' && submittedApiQuery !== null
  );
  const rawWebJobs = searchMode === 'google' ? googleJobs : (discoverResp?.jobs ?? []);
  const activePortalSet = new Set(
    (searchMode === 'google' ? selectedGooglePortals : selectedApiPortals).map((p) => p.toLowerCase())
  );
  const webJobs =
    activePortalSet.size === 0
      ? rawWebJobs
      : rawWebJobs.filter(
          (j) =>
            activePortalSet.has(j.source.toLowerCase()) ||
            j.source.toLowerCase() === 'google search'
        );
  const webLoading = searchMode === 'google' ? buildingGoogleQuery : apiLoading;

  const togglePortal = (portal: string) => {
    const setter = searchMode === 'google' ? setSelectedGooglePortals : setSelectedApiPortals;
    setter((prev) =>
      prev.includes(portal) ? prev.filter((p) => p !== portal) : [...prev, portal]
    );
  };

  const { data: savedData, isLoading: savedLoading } = useJobs({
    search: savedSearch,
    workMode,
    page,
    pageSize: 12,
  });

  const createJob = useCreateJob();
  const updateStatus = useUpdateApplicationStatus();
  const deleteJob = useDeleteJob();
  const { toast } = useToast();

  // Listen for live jobs captured by the ReferFlow Chrome Extension via SignalR
  useEffect(() => {
    const onCapturedJobs = (ev: Event) => {
      const captured = (ev as CustomEvent<DiscoveredJob[]>).detail;
      if (!Array.isArray(captured) || captured.length === 0) return;
      setSearchMode('google');
      setActiveTab('discover');
      setGoogleJobs((prev) => {
        const merged = [...captured, ...prev];
        const seen = new Set<string>();
        return merged.filter((j) => {
          const k = j.jobUrl.toLowerCase();
          if (seen.has(k)) return false;
          seen.add(k);
          return true;
        });
      });
      toast({
        title: `Imported ${captured.length} job(s) from Google/browser extension`,
        description: 'Click any job listing to run the Referral Agent or apply directly.',
        variant: 'success',
      });
    };
    window.addEventListener('referflow:captured-jobs', onCapturedJobs);
    return () => window.removeEventListener('referflow:captured-jobs', onCapturedJobs);
  }, [toast]);

  const handleWebSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = webInput.trim();
    if (!q) {
      toast({ title: 'Enter a job role, skill, or company name', variant: 'destructive' });
      return;
    }
    setActiveTab('discover');
    if (searchMode === 'apis') {
      setSubmittedApiQuery(q);
      return;
    }

    // Default: Google Search (reframes user query for latest/relevant jobs + opens Google tab)
    setBuildingGoogleQuery(true);
    try {
      const res = await api.post<{
        originalQuery: string;
        reframedQuery: string;
        googleSearchUrl: string;
      }>('/api/jobs/google-query', {
        query: q,
        portals: selectedGooglePortals.length > 0 ? selectedGooglePortals : DEFAULT_GOOGLE_PORTALS,
      });
      setGoogleSearchMeta(res);
      window.open(res.googleSearchUrl, '_blank', 'noopener,noreferrer');
      toast({
        title: 'Opened Google Search (Past Week Jobs)',
        description: 'Click the ReferFlow Capture extension on that Google tab to import the jobs here.',
      });
    } catch (err: any) {
      toast({ title: 'Could not build Google job query', description: err.message, variant: 'destructive' });
    } finally {
      setBuildingGoogleQuery(false);
    }
  };

  const ensureSavedJob = async (webJob: DiscoveredJob): Promise<{ job: Job; applicationId?: string }> => {
    const existing = savedData?.items.find(
      (j) =>
        (j.jobUrl && j.jobUrl.toLowerCase() === webJob.jobUrl.toLowerCase()) ||
        (j.externalJobId && j.externalJobId === webJob.externalId)
    );
    if (existing) {
      return { job: existing, applicationId: existing.primaryApplicationId || undefined };
    }

    const created = await createJob.mutateAsync({
      companyName: webJob.companyName,
      title: webJob.title,
      externalJobId: webJob.externalId,
      jobPlatform: webJob.source,
      jobUrl: webJob.jobUrl,
      description: webJob.description || `${webJob.title} at ${webJob.companyName}`,
      requiredSkills: webJob.tags,
      location: webJob.location || undefined,
      workMode: webJob.workMode,
      employmentType: webJob.employmentType,
      salaryRange: webJob.salaryRange || undefined,
      sourceMethod: 'JobUrl',
      createApplicationAutomatically: true,
    });
    return { job: created, applicationId: created.primaryApplicationId || undefined };
  };

  const handleOpenReferralAgent = async () => {
    if (!actionTarget) return;
    setBusyAction(true);
    try {
      if (actionTarget.kind === 'web') {
        const res = await ensureSavedJob(actionTarget.job);
        setAgentTarget({
          companyName: res.job.companyName,
          jobTitle: res.job.title,
          jobId: res.job.id,
          applicationId: res.applicationId,
        });
      } else {
        setAgentTarget({
          companyName: actionTarget.job.companyName,
          jobTitle: actionTarget.job.title,
          jobId: actionTarget.job.id,
          applicationId: actionTarget.job.primaryApplicationId || undefined,
        });
      }
      setActionTarget(null);
      setAgentOpen(true);
    } catch (err: any) {
      toast({ title: 'Could not launch Referral Agent', description: err.message, variant: 'destructive' });
    } finally {
      setBusyAction(false);
    }
  };

  const handleDirectApply = async () => {
    if (!actionTarget) return;
    const targetUrl = actionTarget.job.jobUrl;
    if (!targetUrl) {
      toast({ title: 'No external job URL available for this listing', variant: 'destructive' });
      return;
    }

    setBusyAction(true);
    try {
      let appId: string | undefined;
      if (actionTarget.kind === 'web') {
        const res = await ensureSavedJob(actionTarget.job);
        appId = res.applicationId;
      } else {
        appId = actionTarget.job.primaryApplicationId || undefined;
      }
      if (appId) {
        await updateStatus.mutateAsync({
          id: appId,
          status: 'Applied',
          reason: 'Direct apply redirected to job URL',
        }).catch(() => {});
      }
      setActionTarget(null);
      window.open(targetUrl, '_blank', 'noopener,noreferrer');
      toast({ title: 'Redirected to job posting', description: 'Tracked as Applied in your pipeline.', variant: 'success' });
    } catch {
      setActionTarget(null);
      window.open(targetUrl, '_blank', 'noopener,noreferrer');
    } finally {
      setBusyAction(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    await deleteJob.mutateAsync(deleteId);
    toast({ title: 'Job removed', variant: 'success' });
    setDeleteId(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Jobs</h1>
          <p className="text-sm text-muted-foreground">
            Search newly dropped jobs and launch the Referral Agent or apply directly
          </p>
        </div>
        <Button variant="outline" onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" /> Add Manually / By URL
        </Button>
      </div>

      {/* Minimal Job Search Bar + Google Search / External APIs Radio */}
      <form onSubmit={handleWebSearch} className="space-y-2.5">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              className="pl-9 h-10 bg-card"
              placeholder="Search newly dropped jobs (e.g. React, .NET, Backend Engineer, Product)..."
              value={webInput}
              onChange={(e) => setWebInput(e.target.value)}
            />
          </div>
          <Button type="submit" className="h-10 px-6" disabled={webLoading}>
            <Search className="h-4 w-4" />
            {webLoading ? 'Searching...' : 'Search'}
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs text-muted-foreground">
          <label className="inline-flex items-center gap-2 cursor-pointer font-medium text-foreground">
            <input
              type="radio"
              name="jobSearchSource"
              checked={searchMode === 'google'}
              onChange={() => setSearchMode('google')}
            />
            <span>Google Search (Latest via Extension)</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer font-medium text-foreground">
            <input
              type="radio"
              name="jobSearchSource"
              checked={searchMode === 'apis'}
              onChange={() => setSearchMode('apis')}
            />
            <span>External APIs (Remotive, Himalayas, RemoteOK, Arbeitnow, Jobicy)</span>
          </label>
        </div>

        {/* Multi-select Portal Filter */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-muted-foreground font-medium mr-1">Portals:</span>
          {(searchMode === 'google' ? GOOGLE_PORTAL_OPTIONS : API_PORTAL_OPTIONS).map((portal) => {
            const activeList = searchMode === 'google' ? selectedGooglePortals : selectedApiPortals;
            const checked = activeList.includes(portal);
            return (
              <button
                key={portal}
                type="button"
                onClick={() => togglePortal(portal)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  checked
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border bg-card text-muted-foreground hover:text-foreground'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  readOnly
                  className="h-3 w-3 accent-primary pointer-events-none"
                />
                {portal}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              if (searchMode === 'google') {
                setSelectedGooglePortals(
                  selectedGooglePortals.length === GOOGLE_PORTAL_OPTIONS.length ? [] : [...GOOGLE_PORTAL_OPTIONS]
                );
              } else {
                setSelectedApiPortals(
                  selectedApiPortals.length === API_PORTAL_OPTIONS.length ? [] : [...API_PORTAL_OPTIONS]
                );
              }
            }}
            className="ml-1 text-[11px] text-primary hover:underline"
          >
            {(searchMode === 'google' ? selectedGooglePortals.length === GOOGLE_PORTAL_OPTIONS.length : selectedApiPortals.length === API_PORTAL_OPTIONS.length)
              ? 'Clear'
              : 'Select All'}
          </button>
        </div>
      </form>

      {searchMode === 'google' && googleSearchMeta && activeTab === 'discover' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/20 bg-primary/5 px-4 py-2.5 text-xs">
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-foreground">
              Reframed Google Query (Past Week): <code className="font-normal text-primary">{googleSearchMeta.reframedQuery}</code>
            </p>
            <p className="text-muted-foreground mt-0.5">
              On the opened Google tab, click the <strong>ReferFlow Capture</strong> extension → <strong>Capture Visible Jobs</strong> to import them below.
            </p>
          </div>
          <a href={googleSearchMeta.googleSearchUrl} target="_blank" rel="noreferrer">
            <Button type="button" size="sm" variant="outline" className="bg-card">
              <ExternalLink className="h-3.5 w-3.5" /> Re-open Google Tab
            </Button>
          </a>
        </div>
      )}

      {/* Tabs: Live Web Discovery vs Tracked Jobs */}
      <div className="flex items-center gap-2 border-b pb-3">
        <Button
          size="sm"
          variant={activeTab === 'discover' ? 'default' : 'outline'}
          onClick={() => setActiveTab('discover')}
        >
          <Globe className="h-3.5 w-3.5" /> Job Listings {webJobs.length > 0 || submittedApiQuery !== null ? `(${webJobs.length})` : ''}
        </Button>
        <Button
          size="sm"
          variant={activeTab === 'saved' ? 'default' : 'outline'}
          onClick={() => setActiveTab('saved')}
        >
          <Briefcase className="h-3.5 w-3.5" /> My Tracked Jobs ({savedData?.totalCount ?? 0})
        </Button>
      </div>

      {activeTab === 'discover' && (
        <>
          {(searchMode === 'apis' && submittedApiQuery === null) || (searchMode === 'google' && googleJobs.length === 0 && !googleSearchMeta) ? (
            <EmptyState
              icon={<Globe className="h-6 w-6" />}
              title="Search newly dropped jobs"
              description={
                searchMode === 'google'
                  ? 'Enter a role or skill and click Search to open a reframed latest-jobs Google search, then capture listings using the ReferFlow Chrome extension.'
                  : 'Enter a role, skill, or keyword above and click Search to pull live listings from external job boards.'
              }
            />
          ) : webLoading ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              {searchMode === 'google' ? 'Reframing query & opening Google Search...' : 'Searching live job listings...'}
            </div>
          ) : searchMode === 'apis' && webError ? (
            <EmptyState
              title="Job search failed"
              description="Could not reach external job feeds right now. Try again or add a job manually."
            />
          ) : webJobs.length === 0 ? (
            <EmptyState
              icon={<Search className="h-6 w-6" />}
              title={searchMode === 'google' ? 'Waiting for captured Google jobs' : `No jobs found for "${submittedApiQuery}"`}
              description={
                searchMode === 'google'
                  ? 'Click the ReferFlow Capture extension on your Google Search tab and choose "Capture Visible Jobs to ReferFlow".'
                  : "Try broader keywords such as 'Engineer', 'React', 'Python', or 'Backend'."
              }
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {webJobs.map((job) => (
                <Card
                  key={`${job.source}-${job.externalId}`}
                  onClick={() => setActionTarget({ kind: 'web', job })}
                  className="flex cursor-pointer flex-col justify-between p-5 transition-all hover:border-primary/50 hover:shadow-md"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-xs font-semibold text-primary">{job.companyName}</span>
                        <h3 className="mt-0.5 text-base font-semibold line-clamp-2">{job.title}</h3>
                      </div>
                      <Badge className="shrink-0 bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300">
                        {job.source}
                      </Badge>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <Badge className="bg-muted">{job.workMode}</Badge>
                      {job.location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3" /> {job.location}
                        </span>
                      )}
                      {job.salaryRange && <Badge>{job.salaryRange}</Badge>}
                    </div>

                    <p className="mt-3 line-clamp-3 text-xs text-muted-foreground">{job.description}</p>

                    {job.tags.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1">
                        {job.tags.slice(0, 5).map((t) => (
                          <Badge key={t} className="bg-primary/5 text-primary border-primary/15 text-[11px]">
                            {t}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t pt-3 text-xs">
                    <span className="text-muted-foreground">
                      {job.publishedAt
                        ? `Posted ${formatRelativeTime(job.publishedAt)} (${formatLocalDate(job.publishedAt)})`
                        : 'Posted date not listed'}
                    </span>
                    <span className="font-semibold text-primary">Select Job →</span>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      )}

      {activeTab === 'saved' && (
        <>
          <div className="flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder="Filter your tracked jobs..."
                value={savedSearch}
                onChange={(e) => {
                  setSavedSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            <Select className="w-40" value={workMode} onChange={(e) => setWorkMode(e.target.value)}>
              <option value="">All Work Modes</option>
              <option value="Remote">Remote</option>
              <option value="Hybrid">Hybrid</option>
              <option value="Onsite">Onsite</option>
            </Select>
          </div>

          {savedLoading ? (
            <div className="py-12 text-center text-sm text-muted-foreground">Loading tracked jobs...</div>
          ) : !savedData || savedData.items.length === 0 ? (
            <EmptyState
              icon={<Briefcase className="h-6 w-6" />}
              title="No tracked jobs yet"
              description="Search live jobs above or add a job manually."
              action={<Button onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4" /> Add Job</Button>}
            />
          ) : (
            <>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {savedData.items.map((job) => (
                  <Card
                    key={job.id}
                    onClick={() => setActionTarget({ kind: 'saved', job })}
                    className="flex cursor-pointer flex-col justify-between p-5 transition-all hover:border-primary/50 hover:shadow-md"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-xs font-semibold text-primary">{job.companyName}</span>
                          <h3 className="mt-0.5 text-base font-semibold">{job.title}</h3>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteId(job.id);
                          }}
                          className="rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          title="Delete job"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        {job.externalJobId && <Badge className="bg-muted">ID: {job.externalJobId}</Badge>}
                        <Badge className="bg-muted">{job.workMode}</Badge>
                        {job.location && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3" /> {job.location}
                          </span>
                        )}
                      </div>

                      <p className="mt-3 line-clamp-2 text-xs text-muted-foreground">{job.description}</p>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t pt-3 text-xs text-muted-foreground">
                      <span>{job.applicationCount} app(s) · {formatLocalDate(job.createdAt)}</span>
                      <Link
                        to={`/jobs/${job.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="font-medium text-primary hover:underline"
                      >
                        Details →
                      </Link>
                    </div>
                  </Card>
                ))}
              </div>

              {savedData.totalPages > 1 && (
                <div className="flex items-center justify-between pt-2 text-xs text-muted-foreground">
                  <span>Page {savedData.page} of {savedData.totalPages}</span>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
                    <Button variant="outline" size="sm" disabled={page >= savedData.totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
                  </div>
                </div>
              )}
            </>
          )}
        </>
      )}

      {/* Two-Option Modal when selecting any job: Referral Agent vs Direct Apply */}
      <Dialog
        open={Boolean(actionTarget)}
        onClose={() => setActionTarget(null)}
        title={actionTarget ? actionTarget.job.title : ''}
        description={
          actionTarget
            ? `${actionTarget.job.companyName}${actionTarget.job.location ? ` · ${actionTarget.job.location}` : ''}`
            : ''
        }
        maxWidth="max-w-2xl"
      >
        {actionTarget && (
          <div className="space-y-5">
            <div className="max-h-60 overflow-y-auto rounded-lg border bg-muted/30 p-4 text-xs leading-relaxed whitespace-pre-wrap">
              {actionTarget.job.description || 'No description provided.'}
            </div>

            <div className="rounded-lg border bg-card px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-foreground">Official Website Search Query ({actionTarget.job.companyName})</p>
                <code className="block truncate text-[11px] text-muted-foreground">
                  &quot;{actionTarget.job.companyName}&quot; official website (contact OR support OR sales email)
                </code>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 text-xs shrink-0"
                onClick={() => {
                  const q = `"${actionTarget.job.companyName}" official website (contact OR support OR sales email)`;
                  window.open(`https://www.google.com/search?q=${encodeURIComponent(q)}`, '_blank', 'noopener,noreferrer');
                }}
              >
                <Globe className="h-3.5 w-3.5" /> Search Official Website
              </Button>
            </div>

            <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 space-y-3">
              <p className="text-sm font-semibold">Choose an option for this job:</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Button
                  type="button"
                  className="h-auto py-3 flex-col items-start text-left"
                  disabled={busyAction}
                  onClick={handleOpenReferralAgent}
                >
                  <span className="inline-flex items-center gap-2 text-sm font-semibold">
                    <Users className="h-4 w-4" /> Referral Agent
                  </span>
                  <span className="text-[11px] font-normal opacity-90">
                    Find company managers, peers &amp; HR emails and build referral mail
                  </span>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  className="h-auto py-3 flex-col items-start text-left bg-card"
                  disabled={busyAction || !actionTarget.job.jobUrl}
                  onClick={handleDirectApply}
                >
                  <span className="inline-flex items-center gap-2 text-sm font-semibold">
                    <ExternalLink className="h-4 w-4" /> Direct Apply
                  </span>
                  <span className="text-[11px] font-normal text-muted-foreground">
                    {actionTarget.job.jobUrl
                      ? 'Redirect directly to the job posting URL'
                      : 'No external URL available for this job'}
                  </span>
                </Button>
              </div>
            </div>
          </div>
        )}
      </Dialog>

      <CreateJobModal open={createOpen} onClose={() => setCreateOpen(false)} />

      <ReferralAgentModal
        open={agentOpen}
        onClose={() => setAgentOpen(false)}
        defaultCompanyName={agentTarget?.companyName}
        defaultJobTitle={agentTarget?.jobTitle}
        jobId={agentTarget?.jobId}
        applicationId={agentTarget?.applicationId}
        onProceedToComposer={(contacts, appId) => {
          setAgentOpen(false);
          setComposerContacts(contacts);
          setComposerAppId(appId);
          setComposerOpen(true);
        }}
      />

      <EmailComposerModal
        open={composerOpen}
        onClose={() => {
          setComposerOpen(false);
          setComposerContacts([]);
        }}
        defaultApplicationId={composerAppId}
        selectedContacts={composerContacts}
      />

      <ConfirmDialog
        open={Boolean(deleteId)}
        onClose={() => setDeleteId(null)}
        onConfirm={confirmDelete}
        title="Remove Job Opportunity"
        message="This will soft-delete the job and hide associated draft views. Continue?"
        loading={deleteJob.isPending}
      />
    </div>
  );
}

export function JobDetailPage() {
  const { id } = useParams();
  const { data: job, isLoading } = useJob(id);
  const analyze = useAnalyzeJob();

  if (isLoading) return <div className="p-8 text-center text-sm text-muted-foreground">Loading job...</div>;
  if (!job) return <EmptyState title="Job not found" description="It may have been removed." />;

  return (
    <div className="space-y-6">
      <Link to="/jobs" className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Jobs
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-primary">{job.companyName}</p>
          <h1 className="text-2xl font-bold tracking-tight">{job.title}</h1>
          <div className="mt-2 flex flex-wrap gap-2 text-xs text-muted-foreground">
            {job.externalJobId && <Badge>ID: {job.externalJobId}</Badge>}
            <Badge>{job.workMode}</Badge>
            <Badge>{job.employmentType}</Badge>
            {job.location && <Badge>{job.location}</Badge>}
            {job.salaryRange && <Badge>{job.salaryRange}</Badge>}
          </div>
        </div>
        <div className="flex gap-2">
          {job.jobUrl && (
            <a href={job.jobUrl} target="_blank" rel="noreferrer">
              <Button variant="outline" size="sm"><ExternalLink className="h-3.5 w-3.5" /> Direct Apply / Posting</Button>
            </a>
          )}
          <Button size="sm" onClick={() => analyze.mutate({ jobId: job.id })} disabled={analyze.isPending}>
            <Sparkles className="h-3.5 w-3.5" /> {analyze.isPending ? 'Analyzing...' : 'Analyze Resume Match'}
          </Button>
        </div>
      </div>

      {analyze.data && (
        <Card className="border-primary/30 bg-primary/5">
          <CardHeader><CardTitle>AI Resume &amp; Job Match Analysis ({analyze.data.matchScorePercent}%)</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p>{analyze.data.summary}</p>
            <div className="flex flex-wrap gap-1.5">
              {analyze.data.matchingSkills.map((s) => (
                <Badge key={s} className="bg-emerald-100 text-emerald-800 border-emerald-200">{s} ✓</Badge>
              ))}
              {analyze.data.missingSkills.map((s) => (
                <Badge key={s} className="bg-amber-100 text-amber-800 border-amber-200">{s} (Gap)</Badge>
              ))}
            </div>
            <ul className="list-disc pl-5 text-xs text-muted-foreground space-y-1">
              {analyze.data.suggestedOutreachAngles.map((a, i) => <li key={i}>{a}</li>)}
            </ul>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle>Job Description</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <p className="whitespace-pre-wrap text-sm leading-relaxed">{job.description}</p>
          {job.personalNotes && (
            <div className="rounded-lg bg-muted/60 p-3 text-xs">
              <strong>Personal Notes:</strong> {job.personalNotes}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
