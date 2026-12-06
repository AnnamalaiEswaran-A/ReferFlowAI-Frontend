import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckSquare, ChevronDown, ChevronUp, ExternalLink, Globe, Mail, Plus, RefreshCw, Search, ShieldCheck, Sparkles, Square, Users } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '@/api/client';
import { Badge, Button, Dialog, Input, Select } from '@/components/ui/Primitives';
import { useToast } from '@/contexts/AppContexts';
import type { Contact, ContactRelationshipType, DiscoverContactsResponse, DiscoveredContact, FailedCapturedProfile, ResolveDomainResponse } from '@/types/api';

export function ReferralAgentModal({
  open,
  onClose,
  defaultCompanyName = '',
  defaultJobTitle = '',
  jobId,
  applicationId,
  onProceedToComposer,
}: {
  open: boolean;
  onClose: () => void;
  defaultCompanyName?: string;
  defaultJobTitle?: string;
  jobId?: string;
  applicationId?: string;
  onProceedToComposer: (contacts: Contact[], applicationId?: string) => void;
}) {
  const qc = useQueryClient();
  const { toast } = useToast();

  const [companyName, setCompanyName] = useState(defaultCompanyName);
  const [companyDomain, setCompanyDomain] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<DiscoverContactsResponse | null>(null);
  const [contacts, setContacts] = useState<DiscoveredContact[]>([]);
  const [failedContacts, setFailedContacts] = useState<FailedCapturedProfile[]>([]);
  const [capturedPeoplePool, setCapturedPeoplePool] = useState<Array<{ name: string; headline?: string | null; profileUrl?: string | null }>>([]);
  const [domainMeta, setDomainMeta] = useState<ResolveDomainResponse | null>(null);
  const [scanningDomain, setScanningDomain] = useState(false);
  const [retryingFailed, setRetryingFailed] = useState(false);
  const [showFailedDetails, setShowFailedDetails] = useState(false);
  const [hasTriedAltApproach, setHasTriedAltApproach] = useState(false);
  const [selectedEmails, setSelectedEmails] = useState<Set<string>>(new Set());
  const [sendAllPatterns, setSendAllPatterns] = useState(true);
  const [roleFilter, setRoleFilter] = useState<'All' | 'Manager' | 'Same Role' | 'HR / Recruiter'>('All');

  // Inline "Add person by name" helper
  const [manualName, setManualName] = useState('');
  const [manualRole, setManualRole] = useState('');
  const [resolvingName, setResolvingName] = useState(false);

  const runDiscovery = async (comp: string, dom?: string) => {
    if (!comp.trim()) return;
    setLoading(true);
    try {
      const res = await api.post<DiscoverContactsResponse>('/api/contacts/discover', {
        companyName: comp.trim(),
        companyDomain: dom?.trim() || null,
        jobTitle: defaultJobTitle || null,
        jobId: jobId || null,
        applicationId: applicationId || null,
        limit: 20,
      });
      setResult(res);
      setContacts(res.contacts);
      setFailedContacts(res.failedContacts ?? []);
      setHasTriedAltApproach(false);
      setShowFailedDetails(false);
      if (res.resolvedDomain && !dom) setCompanyDomain(res.resolvedDomain);
      setSelectedEmails(new Set());
    } catch (err: any) {
      toast({ title: 'Contact discovery failed', description: err.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      setCompanyName(defaultCompanyName);
      setCompanyDomain('');
      setDomainMeta(null);
      setResult(null);
      setContacts([]);
      setFailedContacts([]);
      setCapturedPeoplePool([]);
      setHasTriedAltApproach(false);
      setShowFailedDetails(false);
      setSelectedEmails(new Set());
      setRoleFilter('All');
    }
  }, [open, defaultCompanyName, jobId, applicationId]);

  // Listen for live domain captured from Official Website via Browser Extension
  useEffect(() => {
    if (!open) return;
    const onCapturedDomain = (ev: Event) => {
      const payload = (ev as CustomEvent<ResolveDomainResponse>).detail;
      if (!payload) return;
      setDomainMeta(payload);
      if (payload.resolvedDomain) setCompanyDomain(payload.resolvedDomain);
      toast({
        title: payload.resolvedDomain
          ? `Domain confirmed: ${payload.resolvedDomain}`
          : 'Website scanned, no domain detected',
        description: payload.domainSource,
        variant: payload.resolvedDomain ? 'success' : 'default',
      });
    };
    window.addEventListener('referflow:captured-domain', onCapturedDomain);
    return () => window.removeEventListener('referflow:captured-domain', onCapturedDomain);
  }, [open, toast]);

  // Listen for live contacts captured by the ReferFlow Browser Extension via SignalR
  useEffect(() => {
    if (!open) return;
    const onCaptured = (ev: Event) => {
      const payload = (ev as CustomEvent<DiscoverContactsResponse>).detail;
      const incomingSucceeded = payload?.contacts ?? [];
      const incomingFailed = payload?.failedContacts ?? [];
      if (!payload || (incomingSucceeded.length === 0 && incomingFailed.length === 0)) return;

      setResult(payload);
      setHasTriedAltApproach(false);
      if (payload.resolvedDomain && !companyDomain) setCompanyDomain(payload.resolvedDomain);

      // Keep raw pool so user can re-test against a newly updated official domain
      setCapturedPeoplePool((prev) => {
        const incoming = [
          ...incomingSucceeded.map((c) => ({ name: c.name, headline: c.role, profileUrl: c.linkedInUrl })),
          ...incomingFailed.map((f) => ({ name: f.name, headline: f.rawHeadline || f.role, profileUrl: f.linkedInUrl })),
        ];
        const map = new Map<string, { name: string; headline?: string | null; profileUrl?: string | null }>();
        [...prev, ...incoming].forEach((p) => map.set(p.name.trim().toLowerCase(), p));
        return Array.from(map.values());
      });

      const succeededNames = new Set(incomingSucceeded.map((c) => c.name.trim().toLowerCase()));
      setContacts((prev) => {
        const merged = [...incomingSucceeded, ...prev];
        const seen = new Set<string>();
        return merged.filter((c) => {
          const k = c.email.toLowerCase();
          if (seen.has(k)) return false;
          seen.add(k);
          return true;
        });
      });

      setFailedContacts((prev) => {
        const merged = [...incomingFailed, ...prev].filter(
          (f) => !succeededNames.has(f.name.trim().toLowerCase())
        );
        const seen = new Set<string>();
        return merged.filter((f) => {
          const k = f.name.trim().toLowerCase();
          if (seen.has(k)) return false;
          seen.add(k);
          return true;
        });
      });

      toast({
        title: `Extension capture: ${incomingSucceeded.length} verified, ${incomingFailed.length} failed`,
        description: payload.detectedPattern
          ? `${payload.companyName} · Pattern: ${payload.detectedPattern}`
          : `Company: ${payload.companyName}`,
        variant: incomingSucceeded.length > 0 ? 'success' : 'default',
      });
    };
    window.addEventListener('referflow:captured-contacts', onCaptured);
    return () => window.removeEventListener('referflow:captured-contacts', onCaptured);
  }, [open, companyDomain, toast]);

  const handleScanWebsiteDomain = async () => {
    const raw = companyDomain.trim();
    if (!raw) {
      toast({ title: 'Enter an official website URL or domain first', variant: 'destructive' });
      return;
    }
    setScanningDomain(true);
    try {
      const res = await api.post<ResolveDomainResponse>('/api/contacts/import-domain', {
        companyName: companyName.trim() || 'Target Company',
        websiteUrl: raw,
      });
      setDomainMeta(res);
      if (res.resolvedDomain) setCompanyDomain(res.resolvedDomain);
      toast({
        title: res.resolvedDomain ? `Resolved domain: ${res.resolvedDomain}` : 'No corporate domain found on website',
        description: res.domainSource,
        variant: res.resolvedDomain ? 'success' : 'default',
      });
    } catch (err: any) {
      toast({ title: 'Website scan failed', description: err.message, variant: 'destructive' });
    } finally {
      setScanningDomain(false);
    }
  };

  const handleRetestImportedWithDomain = async () => {
    if (capturedPeoplePool.length === 0) return;
    setLoading(true);
    try {
      const res = await api.post<DiscoverContactsResponse>('/api/contacts/import-captured', {
        companyName: companyName.trim() || 'Target Company',
        companyDomain: companyDomain.trim() || null,
        jobTitle: defaultJobTitle || null,
        people: capturedPeoplePool,
      });
      setResult(res);
      setContacts(res.contacts ?? []);
      setFailedContacts(res.failedContacts ?? []);
      setHasTriedAltApproach(false);
      toast({
        title: `Tested ${capturedPeoplePool.length} imported profile(s)`,
        description: `${res.contacts?.length ?? 0} succeeded · ${res.failedContacts?.length ?? 0} failed`,
        variant: (res.contacts?.length ?? 0) > 0 ? 'success' : 'default',
      });
    } catch (err: any) {
      toast({ title: 'Pattern test failed', description: err.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handleRetryFailed = async (allowPatternFallback = false) => {
    if (failedContacts.length === 0) return;
    setRetryingFailed(true);
    try {
      const res = await api.post<DiscoverContactsResponse>('/api/contacts/retry-failed', {
        companyName: companyName.trim() || result?.companyName || 'Target Company',
        companyDomain: companyDomain.trim() || result?.resolvedDomain || null,
        jobTitle: defaultJobTitle || null,
        failedProfiles: failedContacts,
        previouslyTestedPattern: result?.detectedPattern || null,
        allowPatternFallback,
      });

      setHasTriedAltApproach(true);
      const rescued = res.contacts ?? [];
      const stillFailed = res.failedContacts ?? [];

      if (rescued.length > 0) {
        setContacts((prev) => {
          const merged = [...rescued, ...prev];
          const seen = new Set<string>();
          return merged.filter((c) => {
            const k = c.email.toLowerCase();
            if (seen.has(k)) return false;
            seen.add(k);
            return true;
          });
        });
      }
      setFailedContacts(stillFailed);
      setResult((prev) => ({
        companyName: res.companyName || prev?.companyName || companyName,
        resolvedDomain: res.resolvedDomain || prev?.resolvedDomain,
        hasValidMxRecords: res.hasValidMxRecords ?? prev?.hasValidMxRecords ?? false,
        contacts: [...rescued, ...contacts],
        sourcesChecked: Array.from(new Set([...(prev?.sourcesChecked ?? []), ...(res.sourcesChecked ?? [])])),
        detectedPattern: res.detectedPattern || prev?.detectedPattern,
        patternSource: res.patternSource || prev?.patternSource,
        smtpStatus: res.smtpStatus || prev?.smtpStatus,
        failedContacts: stillFailed,
      }));

      toast({
        title: rescued.length > 0
          ? `Matched ${rescued.length} failed profile(s) with alternate approach!`
          : 'Alternate approach finished',
        description: stillFailed.length > 0
          ? `${stillFailed.length} profile(s) still could not be verified.`
          : 'All failed profiles were resolved.',
        variant: rescued.length > 0 ? 'success' : 'default',
      });
    } catch (err: any) {
      toast({ title: 'Retry failed', description: err.message, variant: 'destructive' });
    } finally {
      setRetryingFailed(false);
    }
  };

  const openOfficialWebsiteSearchTab = () => {
    const comp = companyName.trim() || 'Company';
    const q = `"${comp}" official website (contact OR support OR sales email)`;
    window.open(`https://www.google.com/search?q=${encodeURIComponent(q)}`, '_blank', 'noopener,noreferrer');
  };

  const openGoogleSearchTab = () => {
    const comp = companyName.trim() || 'Company';
    const roleClause = defaultJobTitle
      ? `("Manager" OR "Recruiter" OR "HR" OR "${defaultJobTitle}")`
      : `("Engineering Manager" OR "Recruiter" OR "HR" OR "Software Engineer")`;
    const q = `site:linkedin.com/in "${comp}" ${roleClause}`;
    window.open(`https://www.google.com/search?q=${encodeURIComponent(q)}`, '_blank', 'noopener,noreferrer');
  };

  const openLinkedInSearchTab = () => {
    const comp = companyName.trim() || 'Company';
    const kw = `${comp} ${defaultJobTitle || 'Recruiter Manager'}`.trim();
    window.open(`https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(kw)}`, '_blank', 'noopener,noreferrer');
  };

  const toggleSelect = (email: string) => {
    setSelectedEmails((prev) => {
      const next = new Set(prev);
      if (next.has(email)) next.delete(email);
      else next.add(email);
      return next;
    });
  };

  const visibleContacts = contacts.filter((c) => roleFilter === 'All' || c.roleCategory === roleFilter);

  const toggleSelectAllVisible = () => {
    const allSelected = visibleContacts.length > 0 && visibleContacts.every((c) => selectedEmails.has(c.email));
    setSelectedEmails((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        visibleContacts.forEach((c) => next.delete(c.email));
      } else {
        visibleContacts.forEach((c) => next.add(c.email));
      }
      return next;
    });
  };

  const updateContactEmail = (idx: number, newEmail: string) => {
    const oldEmail = contacts[idx].email;
    setContacts((prev) => prev.map((c, i) => (i === idx ? { ...c, email: newEmail } : c)));
    setSelectedEmails((prev) => {
      if (!prev.has(oldEmail)) return prev;
      const next = new Set(prev);
      next.delete(oldEmail);
      next.add(newEmail);
      return next;
    });
  };

  const handleResolveManualPerson = async (e: React.FormEvent) => {
    e.preventDefault();
    const dom = companyDomain.trim() || result?.resolvedDomain;
    if (!manualName.trim() || !dom) {
      toast({ title: 'Enter employee name and company domain', variant: 'destructive' });
      return;
    }
    setResolvingName(true);
    try {
      const resolved = await api.post<DiscoveredContact>('/api/contacts/resolve-email', {
        fullName: manualName.trim(),
        companyDomain: dom,
        role: manualRole.trim() || 'Employee',
        companyName: companyName.trim() || dom,
      });
      setContacts((prev) => [resolved, ...prev]);
      setSelectedEmails((prev) => new Set(prev).add(resolved.email));
      setManualName('');
      setManualRole('');
    } catch (err: any) {
      toast({ title: 'Could not resolve email', description: err.message, variant: 'destructive' });
    } finally {
      setResolvingName(false);
    }
  };

  const mapRelationship = (cat: string): ContactRelationshipType => {
    if (cat === 'HR / Recruiter') return 'Recruiter';
    if (cat === 'Manager') return 'HiringManager';
    return 'Employee';
  };

  const handleProceed = async () => {
    const chosen = contacts.filter((c) => selectedEmails.has(c.email));
    if (chosen.length === 0) {
      toast({ title: 'Select at least one contact first', variant: 'destructive' });
      return;
    }

    const emailToProbeGroup = new Map<string, string>();
    const payloadContacts: Array<{
      name: string;
      email: string;
      companyName: string;
      designation: string;
      linkedInUrl: string | null;
      contactSource: string;
      relationshipType: ContactRelationshipType;
    }> = [];

    chosen.forEach((c, idx) => {
      const candidates =
        sendAllPatterns && c.emailIsPatternSuggestion && c.alternativeEmails.length > 0
          ? Array.from(new Set([c.email, ...c.alternativeEmails].map((e) => e.trim()).filter(Boolean))).slice(0, 3)
          : [c.email];

      const groupId =
        candidates.length > 1 ? `p-${Date.now().toString(36)}-${idx}` : undefined;

      candidates.forEach((em) => {
        if (groupId) emailToProbeGroup.set(em.toLowerCase(), groupId);
        payloadContacts.push({
          name: c.name,
          email: em,
          companyName: c.companyName || companyName,
          designation: c.role,
          linkedInUrl: c.linkedInUrl || null,
          contactSource: c.source,
          relationshipType: mapRelationship(c.roleCategory),
        });
      });
    });

    setSaving(true);
    try {
      const saved = await api.post<Contact[]>('/api/contacts/ensure-linked', {
        applicationId: applicationId || null,
        contacts: payloadContacts,
      });
      const enriched = saved.map((s) => ({
        ...s,
        probeGroupId: emailToProbeGroup.get(s.email.toLowerCase()),
      }));
      qc.invalidateQueries({ queryKey: ['contacts'] });
      if (applicationId) qc.invalidateQueries({ queryKey: ['application', applicationId] });
      onProceedToComposer(enriched, applicationId);
    } catch (err: any) {
      toast({ title: 'Could not save selected contacts', description: err.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Referral Agent — Company Contact Finder"
      description={defaultJobTitle ? `Finding referrers for ${defaultJobTitle}` : 'Search employees, managers, and HR at any target company'}
      maxWidth="max-w-4xl"
    >
      <div className="space-y-4">
        {/* Manual company / domain input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runDiscovery(companyName, companyDomain);
          }}
          className="flex flex-wrap gap-2"
        >
          <Input
            className="flex-1 min-w-[160px]"
            placeholder="Company name (e.g. Stripe, Datadog)..."
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
          />
          <Input
            className="w-56"
            placeholder="Domain or Official Site URL..."
            value={companyDomain}
            onChange={(e) => setCompanyDomain(e.target.value)}
          />
          <Button type="button" variant="outline" disabled={!companyDomain.trim() || scanningDomain} onClick={handleScanWebsiteDomain}>
            <Globe className="h-4 w-4" /> {scanningDomain ? 'Scanning...' : 'Scan Site'}
          </Button>
          <Button type="submit" disabled={!companyName.trim() || loading}>
            <Search className="h-4 w-4" /> {loading ? 'Searching...' : 'Find Contacts'}
          </Button>
        </form>

        {/* Guided 2-Step Extension Workflow: Official Website Domain + LinkedIn People */}
        <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-foreground">
                1. Find Official Website &amp; Sales/Support Email Domain
              </p>
              <code className="block truncate text-[11px] text-muted-foreground">
                &quot;{companyName.trim() || 'Company'}&quot; official website (contact OR support OR sales email)
              </code>
              {domainMeta?.resolvedDomain && (
                <p className="mt-0.5 text-[11px] text-emerald-700 dark:text-emerald-400">
                  Confirmed <strong>{domainMeta.resolvedDomain}</strong> · {domainMeta.domainSource}
                </p>
              )}
            </div>
            <Button type="button" size="sm" variant="outline" className="bg-card h-7 text-xs shrink-0" onClick={openOfficialWebsiteSearchTab} disabled={!companyName.trim()}>
              <Globe className="h-3 w-3" /> Search Official Website
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-primary/15 pt-2">
            <span className="text-muted-foreground">
              <strong>2. Get People from LinkedIn:</strong> Open search, capture via Chrome Extension (<em>Website Domain</em> then <em>People</em>), then test in ReferFlow:
            </span>
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="outline" className="bg-card h-7 text-xs" onClick={openGoogleSearchTab} disabled={!companyName.trim()}>
                <ExternalLink className="h-3 w-3" /> Open Google LinkedIn Search
              </Button>
              <Button type="button" size="sm" variant="outline" className="bg-card h-7 text-xs" onClick={openLinkedInSearchTab} disabled={!companyName.trim()}>
                <ExternalLink className="h-3 w-3" /> Open LinkedIn People Search
              </Button>
              {capturedPeoplePool.length > 0 && (
                <Button type="button" size="sm" className="h-7 text-xs" disabled={loading} onClick={handleRetestImportedWithDomain}>
                  <RefreshCw className="h-3 w-3" /> Test Imported ({capturedPeoplePool.length})
                </Button>
              )}
            </div>
          </div>
        </div>

        {result && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span>
                Domain: <strong>{result.resolvedDomain || 'Unknown'}</strong>
              </span>
              {result.hasValidMxRecords && (
                <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 gap-1 dark:bg-emerald-950/60 dark:text-emerald-300">
                  <ShieldCheck className="h-3 w-3" /> DNS MX Valid
                </Badge>
              )}
              {result.detectedPattern && (
                <Badge className="font-mono text-[11px] bg-card">
                  Pattern: {result.detectedPattern}{result.patternSource ? ` (${result.patternSource})` : ''}
                </Badge>
              )}
              {result.smtpStatus && (
                <Badge
                  className={`text-[11px] bg-card ${
                    result.smtpStatus === 'Verified'
                      ? 'border-emerald-300 text-emerald-700 dark:text-emerald-300'
                      : result.smtpStatus === 'CatchAll'
                      ? 'border-amber-300 text-amber-700 dark:text-amber-300'
                      : 'text-muted-foreground'
                  }`}
                >
                  SMTP: {result.smtpStatus}
                </Badge>
              )}
              <span className="text-muted-foreground">Sources: {result.sourcesChecked.join(' · ')}</span>
            </div>
            <span className="font-semibold text-emerald-700 dark:text-emerald-400">
              {contacts.length} succeeded{failedContacts.length > 0 ? ` · ${failedContacts.length} failed` : ''}
            </span>
          </div>
        )}

        {/* Failed profiles retry bar */}
        {failedContacts.length > 0 && (
          <div className="rounded-lg border border-amber-200 bg-amber-50/70 dark:border-amber-900/60 dark:bg-amber-950/30 px-3 py-2.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" />
                <span>
                  <strong>{failedContacts.length}</strong> profile(s) failed initial verification and are hidden from the list.
                </span>
                <button
                  type="button"
                  onClick={() => setShowFailedDetails((v) => !v)}
                  className="inline-flex items-center gap-0.5 text-amber-800 dark:text-amber-300 underline hover:opacity-80"
                >
                  {showFailedDetails ? 'Hide reasons' : 'View reasons'}
                  {showFailedDetails ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 bg-card text-xs border-amber-300"
                  disabled={retryingFailed}
                  onClick={() => handleRetryFailed(false)}
                >
                  <RefreshCw className={`h-3 w-3 ${retryingFailed ? 'animate-spin' : ''}`} />
                  {retryingFailed ? 'Trying Different Approach...' : `Try Different Approach (${failedContacts.length})`}
                </Button>
                {hasTriedAltApproach && (result?.smtpStatus === 'CatchAll' || result?.smtpStatus === 'Blocked' || result?.smtpStatus === 'Unavailable') && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 text-xs"
                    disabled={retryingFailed}
                    onClick={() => handleRetryFailed(true)}
                  >
                    Include Best Pattern Guesses ({failedContacts.length})
                  </Button>
                )}
              </div>
            </div>
            {showFailedDetails && (
              <div className="max-h-32 overflow-y-auto rounded border bg-background/80 divide-y text-[11px]">
                {failedContacts.map((f, idx) => (
                  <div key={`${f.name}-${idx}`} className="flex items-center justify-between gap-2 px-2.5 py-1.5">
                    <span className="font-medium truncate">{f.name} {f.testedEmail ? `(${f.testedEmail})` : ''}</span>
                    <span className="text-muted-foreground shrink-0">{f.failureReason}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Filter chips + Select All */}
        {contacts.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(['All', 'Manager', 'Same Role', 'HR / Recruiter'] as const).map((cat) => (
                <Button
                  key={cat}
                  type="button"
                  size="sm"
                  variant={roleFilter === cat ? 'default' : 'outline'}
                  onClick={() => setRoleFilter(cat)}
                >
                  {cat}
                </Button>
              ))}
            </div>
            <Button type="button" size="sm" variant="ghost" onClick={toggleSelectAllVisible}>
              {visibleContacts.length > 0 && visibleContacts.every((c) => selectedEmails.has(c.email))
                ? 'Unselect All'
                : `Select All (${visibleContacts.length})`}
            </Button>
          </div>
        )}

        {/* Results list */}
        <div className="max-h-72 overflow-y-auto divide-y rounded-xl border">
          {loading ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              Scanning saved network, Gmail history, company pages, and public org members...
            </div>
          ) : visibleContacts.length === 0 ? (
            <div className="p-8 text-center text-xs text-muted-foreground">
              <Users className="mx-auto mb-2 h-6 w-6 opacity-50" />
              {failedContacts.length > 0
                ? 'No profiles passed initial email verification. Click "Try Different Approach" above to test alternate patterns, name splits, Gravatar, GitHub, and alternate domains.'
                : result
                ? 'No verified contacts found for this company yet. Use the browser extension or add any employee name below.'
                : 'Step 1: Click "Search Official Website" to capture the sales/support email domain via Chrome Extension. Step 2: Open LinkedIn Search and capture profiles via Extension (or click "Find Contacts" above).'}
            </div>
          ) : (
            visibleContacts.map((c) => {
              const globalIdx = contacts.findIndex((x) => x.email === c.email && x.name === c.name);
              const checked = selectedEmails.has(c.email);
              return (
                <div
                  key={`${c.name}-${c.email}`}
                  onClick={() => toggleSelect(c.email)}
                  className={`flex flex-wrap items-center justify-between gap-3 p-3 cursor-pointer transition-colors hover:bg-accent/40 ${
                    checked ? 'bg-primary/5' : ''
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <button type="button" className="mt-0.5 text-primary shrink-0">
                      {checked ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4 text-muted-foreground" />}
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold">{c.name}</span>
                        <Badge className="text-[10px]">{c.roleCategory}</Badge>
                        <Badge
                          className={`text-[10px] ${
                            c.emailIsPatternSuggestion
                              ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300'
                          }`}
                        >
                          {c.verificationStatus}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground truncate">{c.role} · {c.source}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                    {c.alternativeEmails.length > 0 ? (
                      <Select
                        className="h-8 w-56 text-xs"
                        value={c.email}
                        onChange={(e) => updateContactEmail(globalIdx, e.target.value)}
                      >
                        <option value={c.email}>{c.email}</option>
                        {c.alternativeEmails.map((alt) => (
                          <option key={alt} value={alt}>{alt}</option>
                        ))}
                      </Select>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded border bg-background px-2.5 py-1 text-xs font-mono">
                        <Mail className="h-3 w-3 text-muted-foreground" /> {c.email}
                      </span>
                    )}
                    {c.linkedInUrl && (
                      <a
                        href={c.linkedInUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded border p-1.5 text-muted-foreground hover:text-primary"
                        title="Open profile"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Manual Add Person by Name (for anyone spotted on LinkedIn / company page) */}
        <form onSubmit={handleResolveManualPerson} className="rounded-lg border bg-muted/30 p-3 space-y-2">
          <p className="text-xs font-medium">Add Employee by Name (auto-builds corporate email using company domain)</p>
          <div className="flex flex-wrap gap-2">
            <Input className="flex-1 min-w-[160px]" placeholder="Employee Full Name" value={manualName} onChange={(e) => setManualName(e.target.value)} />
            <Input className="w-44" placeholder="Role (e.g. Engineering Manager)" value={manualRole} onChange={(e) => setManualRole(e.target.value)} />
            <Button type="submit" size="sm" variant="outline" disabled={resolvingName || !manualName.trim()}>
              <Plus className="h-3.5 w-3.5" /> Add to List
            </Button>
          </div>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs text-muted-foreground">
              {selectedEmails.size} recipient(s) selected
            </span>
            {contacts.some((c) => selectedEmails.has(c.email) && c.emailIsPatternSuggestion && c.alternativeEmails.length > 0) && (
              <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer text-amber-800 dark:text-amber-300">
                <input
                  type="checkbox"
                  checked={sendAllPatterns}
                  onChange={(e) => setSendAllPatterns(e.target.checked)}
                  className="rounded border-input"
                />
                <span>Send all candidate patterns (auto-trashes Gmail bounces)</span>
              </label>
            )}
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="button" disabled={selectedEmails.size === 0 || saving} onClick={handleProceed}>
              <Sparkles className="h-4 w-4" />
              {saving ? 'Preparing...' : `Build Referral Email (${selectedEmails.size})`}
            </Button>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
