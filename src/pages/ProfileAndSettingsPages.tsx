import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, FileText, FileUp, Mail, Moon, Sparkles, Sun, Trash2, Unlink } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEmailAccounts, useProfile, useResumes, useUpdateProfile } from '@/api/hooks';
import { api } from '@/api/client';
import { useTheme, useToast } from '@/contexts/AppContexts';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select, Textarea } from '@/components/ui/Primitives';
import { formatLocalDateTime } from '@/lib/utils';
import type { ParsedProfileSuggestion, Resume, ResumeVersion } from '@/types/api';

export function ProfilePage() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data: profile } = useProfile();
  const { data: resumes = [] } = useResumes();
  const updateProfile = useUpdateProfile();

  const [fullName, setFullName] = useState('');
  const [headline, setHeadline] = useState('');
  const [designation, setDesignation] = useState('');
  const [experience, setExperience] = useState('0');
  const [company, setCompany] = useState('');
  const [skills, setSkills] = useState('');
  const [roles, setRoles] = useState('');
  const [locations, setLocations] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [linkedInUrl, setLinkedInUrl] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [resumeTitle, setResumeTitle] = useState('');
  const [autoFillingVersionId, setAutoFillingVersionId] = useState<string | null>(null);
  const [editingVersion, setEditingVersion] = useState<ResumeVersion | null>(null);
  const [editText, setEditText] = useState('');
  const [editSkills, setEditSkills] = useState('');
  const [editSummary, setEditSummary] = useState('');

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName);
      setHeadline(profile.headline);
      setDesignation(profile.currentDesignation);
      setExperience(String(profile.totalExperienceYears));
      setCompany(profile.currentCompany);
      setSkills(profile.technicalSkills.join(', '));
      setRoles(profile.preferredRoles.join(', '));
      setLocations(profile.preferredLocations.join(', '));
      setContactEmail(profile.contactEmail);
      setLinkedInUrl(profile.linkedInUrl || '');
      setPortfolioUrl(profile.portfolioUrl || '');
    }
  }, [profile]);

  const applyProfileSuggestion = (s: ParsedProfileSuggestion): number => {
    let updated = 0;
    if (s.fullName) { setFullName(s.fullName); updated++; }
    if (s.contactEmail) { setContactEmail(s.contactEmail); updated++; }
    if (s.headline) { setHeadline(s.headline); updated++; }
    if (s.currentDesignation) { setDesignation(s.currentDesignation); updated++; }
    if (s.currentCompany) { setCompany(s.currentCompany); updated++; }
    if (s.totalExperienceYears != null && s.totalExperienceYears > 0) {
      setExperience(String(s.totalExperienceYears));
      updated++;
    }
    if (s.technicalSkills?.length > 0) {
      setSkills(s.technicalSkills.join(', '));
      updated++;
    }
    if (s.preferredRoles?.length > 0) {
      setRoles(s.preferredRoles.join(', '));
      updated++;
    }
    if (s.preferredLocations?.length > 0) {
      setLocations(s.preferredLocations.join(', '));
      updated++;
    }
    if (s.linkedInUrl) { setLinkedInUrl(s.linkedInUrl); updated++; }
    if (s.portfolioUrl) { setPortfolioUrl(s.portfolioUrl); updated++; }
    return updated;
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateProfile.mutateAsync({
        fullName,
        headline,
        currentDesignation: designation,
        totalExperienceYears: Number(experience) || 0,
        currentCompany: company,
        technicalSkills: skills.split(',').map((s) => s.trim()).filter(Boolean),
        preferredRoles: roles.split(',').map((s) => s.trim()).filter(Boolean),
        preferredLocations: locations.split(',').map((s) => s.trim()).filter(Boolean),
        contactEmail,
        linkedInUrl: linkedInUrl || null,
        portfolioUrl: portfolioUrl || profile?.portfolioUrl || null,
        defaultFollowUpIntervalDays: profile?.defaultFollowUpIntervalDays ?? 4,
        timeZoneId: profile?.timeZoneId || 'UTC',
        onboardingCompleted: true,
      });
      toast({ title: 'Profile updated', variant: 'success' });
    } catch (err: any) {
      toast({ title: 'Update failed', description: err.message, variant: 'destructive' });
    }
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>, existingResumeId?: string) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    if (resumeTitle) fd.append('title', resumeTitle);
    if (existingResumeId) fd.append('resumeId', existingResumeId);
    try {
      const uploaded = await api.post<Resume>('/api/resumes', fd);
      setResumeTitle('');
      qc.invalidateQueries({ queryKey: ['resumes'] });
      const latestVer = uploaded.versions?.[0];
      if (latestVer && !latestVer.extractedText?.trim()) {
        toast({
          title: 'Resume uploaded, but no text was readable',
          description: 'If this PDF is a scanned image, please upload a text-based PDF or DOCX.',
          variant: 'destructive',
        });
      } else if (uploaded.suggestedProfile) {
        const count = applyProfileSuggestion(uploaded.suggestedProfile);
        toast({
          title: 'Resume parsed & profile auto-filled',
          description: count > 0
            ? `Populated ${count} field(s) in your Professional Profile — review and click Save Profile.`
            : 'Resume parsed successfully.',
          variant: 'success',
        });
      } else {
        toast({ title: 'Resume version uploaded & parsed', variant: 'success' });
      }
    } catch (err: any) {
      toast({ title: 'Upload failed', description: err.message, variant: 'destructive' });
    }
  };

  const handleAutoFillFromVersion = async (versionId: string) => {
    setAutoFillingVersionId(versionId);
    try {
      const suggestion = await api.post<ParsedProfileSuggestion>(`/api/resumes/versions/${versionId}/extract-profile`);
      qc.invalidateQueries({ queryKey: ['resumes'] });
      const count = applyProfileSuggestion(suggestion);
      toast({
        title: count > 0 ? `Auto-filled ${count} profile field(s)` : 'No profile fields detected',
        description: count > 0 ? 'Review the form on the left and click Save Profile.' : 'Try uploading a text-based PDF or DOCX.',
        variant: count > 0 ? 'success' : 'default',
      });
    } catch (err: any) {
      toast({ title: 'Auto-fill failed', description: err.message, variant: 'destructive' });
    } finally {
      setAutoFillingVersionId(null);
    }
  };

  const saveVersionEdits = async () => {
    if (!editingVersion) return;
    await api.put(`/api/resumes/versions/${editingVersion.id}`, {
      extractedText: editText,
      extractedSkills: editSkills.split(',').map((s) => s.trim()).filter(Boolean),
      extractedSummary: editSummary,
    });
    setEditingVersion(null);
    qc.invalidateQueries({ queryKey: ['resumes'] });
    toast({ title: 'Extracted resume details updated', variant: 'success' });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Resume &amp; Profile</h1>
        <p className="text-sm text-muted-foreground">Maintain factual profile details and versioned resumes used by AI outreach</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader><CardTitle>Professional Profile</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleSaveProfile} className="space-y-3.5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">Full Name</label>
                  <Input value={fullName} onChange={(e) => setFullName(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Contact Email</label>
                  <Input type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Headline</label>
                <Input value={headline} onChange={(e) => setHeadline(e.target.value)} />
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium">Current Designation</label>
                  <Input value={designation} onChange={(e) => setDesignation(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Current Company</label>
                  <Input value={company} onChange={(e) => setCompany(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Experience (yrs)</label>
                  <Input type="number" step="0.5" value={experience} onChange={(e) => setExperience(e.target.value)} />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Technical Skills (comma-separated)</label>
                <Input value={skills} onChange={(e) => setSkills(e.target.value)} />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">Preferred Roles</label>
                  <Input value={roles} onChange={(e) => setRoles(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Preferred Locations</label>
                  <Input value={locations} onChange={(e) => setLocations(e.target.value)} />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">LinkedIn URL</label>
                <Input value={linkedInUrl} onChange={(e) => setLinkedInUrl(e.target.value)} />
              </div>
              <Button type="submit" disabled={updateProfile.isPending}>Save Profile</Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader><CardTitle>Resumes &amp; Extracted Details</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Input
                className="flex-1"
                placeholder="New resume title (e.g. Staff Backend Resume)"
                value={resumeTitle}
                onChange={(e) => setResumeTitle(e.target.value)}
              />
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
                <FileUp className="h-4 w-4" /> Upload Resume
                <input type="file" accept=".pdf,.docx,.doc,.txt,.md" className="hidden" onChange={(e) => handleUpload(e)} />
              </label>
            </div>

            <div className="space-y-3">
              {resumes.map((r) => (
                <div key={r.id} className="rounded-xl border p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4 text-primary" />
                      <span className="font-semibold text-sm">{r.title}</span>
                      {r.isDefault && <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200">Default</Badge>}
                    </div>
                    <div className="flex items-center gap-1.5">
                      {!r.isDefault && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={async () => {
                            await api.post(`/api/resumes/${r.id}/default`);
                            qc.invalidateQueries({ queryKey: ['resumes'] });
                          }}
                        >
                          Set Default
                        </Button>
                      )}
                      <label className="cursor-pointer rounded border px-2.5 py-1 text-xs hover:bg-accent">
                        + Version
                        <input type="file" accept=".pdf,.docx,.doc,.txt,.md" className="hidden" onChange={(e) => handleUpload(e, r.id)} />
                      </label>
                      <button
                        type="button"
                        onClick={async () => {
                          await api.del(`/api/resumes/${r.id}`);
                          qc.invalidateQueries({ queryKey: ['resumes'] });
                        }}
                        className="p-1 text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {r.versions.map((v) => (
                    <div key={v.id} className="rounded-lg bg-muted/50 p-3 text-xs space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium truncate">v{v.versionNumber} · {v.fileName}</span>
                        <div className="flex items-center gap-3 shrink-0">
                          <button
                            type="button"
                            disabled={autoFillingVersionId === v.id}
                            onClick={() => handleAutoFillFromVersion(v.id)}
                            className="inline-flex items-center gap-1 text-primary font-medium hover:underline disabled:opacity-50"
                          >
                            <Sparkles className="h-3 w-3" />
                            {autoFillingVersionId === v.id ? 'Extracting...' : 'Auto-Fill Profile'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingVersion(v);
                              setEditText(v.extractedText);
                              setEditSkills(v.extractedSkills.join(', '));
                              setEditSummary(v.extractedSummary || '');
                            }}
                            className="text-muted-foreground hover:text-foreground hover:underline"
                          >
                            Edit extracted details
                          </button>
                        </div>
                      </div>
                      {v.extractedSummary && <p className="text-muted-foreground">{v.extractedSummary}</p>}
                      {v.extractedSkills.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {v.extractedSkills.map((s) => <Badge key={s} className="text-[10px]">{s}</Badge>)}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ))}
            </div>

            {editingVersion && (
              <div className="rounded-xl border border-primary/40 bg-primary/5 p-4 space-y-3">
                <p className="text-xs font-semibold">Editing Extracted Details: {editingVersion.fileName}</p>
                <Input value={editSummary} onChange={(e) => setEditSummary(e.target.value)} placeholder="Summary" />
                <Input value={editSkills} onChange={(e) => setEditSkills(e.target.value)} placeholder="Comma-separated skills" />
                <Textarea rows={4} value={editText} onChange={(e) => setEditText(e.target.value)} />
                <div className="flex justify-end gap-2">
                  <Button size="sm" variant="outline" onClick={() => setEditingVersion(null)}>Cancel</Button>
                  <Button size="sm" onClick={saveVersionEdits}>Save Extracted Info</Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export function SettingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const qc = useQueryClient();
  const { theme, toggleTheme } = useTheme();
  const { toast } = useToast();
  const { data: accounts = [] } = useEmailAccounts();
  const { data: profile } = useProfile();
  const updateProfile = useUpdateProfile();

  const [intervalDays, setIntervalDays] = useState(String(profile?.defaultFollowUpIntervalDays ?? 4));
  const { data: aiConfig, refetch: refetchAiConfig } = useQuery({
    queryKey: ['ai-config'],
    queryFn: () => api.get<{ provider: string; model: string; baseUrl?: string | null; hasApiKey: boolean; enableWebJobSearch: boolean }>('/api/ai/config'),
  });
  const [aiProvider, setAiProvider] = useState('Gemini');
  const [aiModel, setAiModel] = useState('gemini-2.0-flash');
  const [aiBaseUrl, setAiBaseUrl] = useState('');
  const [aiApiKey, setAiApiKey] = useState('');
  const [enableAiWebSearch, setEnableAiWebSearch] = useState(true);
  const [savingAi, setSavingAi] = useState(false);

  useEffect(() => {
    if (profile) setIntervalDays(String(profile.defaultFollowUpIntervalDays));
  }, [profile]);

  useEffect(() => {
    if (aiConfig) {
      setAiProvider(aiConfig.provider);
      setAiModel(aiConfig.model);
      setAiBaseUrl(aiConfig.baseUrl || '');
      setEnableAiWebSearch(aiConfig.enableWebJobSearch);
    }
  }, [aiConfig]);

  useEffect(() => {
    const code = searchParams.get('code');
    if (code) {
      api.post('/api/email/accounts/connect', {
        authorizationCode: code,
        redirectUri: `${window.location.origin}/settings?gmail_callback=1`,
      })
        .then(() => {
          qc.invalidateQueries({ queryKey: ['email-accounts'] });
          toast({ title: 'Gmail account connected!', variant: 'success' });
          setSearchParams({});
        })
        .catch((err) => {
          toast({ title: 'Gmail OAuth failed', description: err.message, variant: 'destructive' });
        });
    }
  }, [searchParams, qc, toast, setSearchParams]);

  const startGmailOAuth = async () => {
    try {
      const res = await api.get<{ authorizationUrl: string }>('/api/email/accounts/auth-url');
      window.location.href = res.authorizationUrl;
    } catch (err: any) {
      toast({
        title: 'Gmail OAuth configuration required',
        description: err.message,
        variant: 'destructive',
      });
    }
  };

  const disconnect = async (id: string) => {
    await api.del(`/api/email/accounts/${id}`);
    qc.invalidateQueries({ queryKey: ['email-accounts'] });
    toast({ title: 'Email account disconnected' });
  };

  const saveFollowUpInterval = async () => {
    if (!profile) return;
    await updateProfile.mutateAsync({
      fullName: profile.fullName,
      headline: profile.headline,
      currentDesignation: profile.currentDesignation,
      totalExperienceYears: profile.totalExperienceYears,
      currentCompany: profile.currentCompany,
      technicalSkills: profile.technicalSkills,
      preferredRoles: profile.preferredRoles,
      preferredLocations: profile.preferredLocations,
      contactEmail: profile.contactEmail,
      linkedInUrl: profile.linkedInUrl,
      portfolioUrl: profile.portfolioUrl,
      defaultFollowUpIntervalDays: Number(intervalDays) || 4,
      timeZoneId: profile.timeZoneId,
      onboardingCompleted: profile.onboardingCompleted,
    });
    toast({ title: 'Follow-up interval updated', variant: 'success' });
  };

  const saveAiConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAi(true);
    try {
      await api.put('/api/ai/config', {
        provider: aiProvider,
        model: aiModel,
        baseUrl: aiBaseUrl.trim() || null,
        apiKey: aiApiKey.trim() || null,
        enableWebJobSearch: enableAiWebSearch,
      });
      setAiApiKey('');
      await refetchAiConfig();
      toast({ title: 'AI model configuration saved (key encrypted)', variant: 'success' });
    } catch (err: any) {
      toast({ title: 'Failed to save AI config', description: err.message, variant: 'destructive' });
    } finally {
      setSavingAi(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">Manage Gmail OAuth integrations, follow-up defaults, and appearance</p>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Connected Email Accounts (Gmail OAuth 2.0)</CardTitle>
            <p className="text-xs text-muted-foreground mt-1">Tokens are encrypted at rest; requests send + modify scopes (to auto-trash bounce spam from Gmail).</p>
          </div>
          <Button onClick={startGmailOAuth}>
            <Mail className="h-4 w-4" /> Connect Gmail via OAuth
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {accounts.length === 0 ? (
            <p className="text-xs text-muted-foreground">No email accounts connected yet.</p>
          ) : (
            <div className="space-y-2.5">
              {accounts.map((a) => (
                <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-xs">
                  <div>
                    <p className="font-semibold text-sm flex items-center gap-2">
                      {a.emailAddress}
                      <Badge className={a.isActive ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : ''}>
                        {a.isActive ? a.syncStatus : 'Disconnected'}
                      </Badge>
                      {a.isActive && !a.canTrashBounces && (
                        <Badge className="bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300">
                          Reconnect to enable Gmail Bounce Auto-Trash
                        </Badge>
                      )}
                    </p>
                    <p className="text-muted-foreground mt-0.5">
                      Last synced: {a.lastSyncedAt ? formatLocalDateTime(a.lastSyncedAt) : 'Never'}
                      {a.lastSyncError ? ` · Error: ${a.lastSyncError}` : ''}
                    </p>
                  </div>
                  {a.isActive && (
                    <Button variant="outline" size="sm" onClick={() => disconnect(a.id)}>
                      <Unlink className="h-3.5 w-3.5" /> Disconnect
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground">
            To enable live Gmail OAuth 2.0 sending and synchronization, configure <code>Gmail:ClientId</code>, <code>Gmail:ClientSecret</code>, and <code>Gmail:RedirectUri</code> in your backend configuration.
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" /> AI Model &amp; Live Web Job Search
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-1">
                Configure Gemini (with Google Search Grounding), Perplexity Sonar, or OpenAI to power both referral emails and live job discovery across LinkedIn, Naukri, Indeed &amp; career sites.
              </p>
            </div>
            {aiConfig?.hasApiKey && (
              <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200">API Key Encrypted</Badge>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={saveAiConfig} className="space-y-3.5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">AI Provider</label>
                <Select
                  value={aiProvider}
                  onChange={(e) => {
                    const p = e.target.value;
                    setAiProvider(p);
                    if (p === 'Gemini') setAiModel('gemini-2.0-flash');
                    else if (p === 'Perplexity') setAiModel('sonar');
                    else setAiModel('gpt-4o-mini');
                  }}
                >
                  <option value="Gemini">Google Gemini (Free Tier + Google Search Grounding)</option>
                  <option value="Perplexity">Perplexity Sonar (Built-in Web Search)</option>
                  <option value="OpenAI">OpenAI / Compatible</option>
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Model</label>
                <Input value={aiModel} onChange={(e) => setAiModel(e.target.value)} placeholder="gemini-2.0-flash" />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">
                  API Key {aiConfig?.hasApiKey ? '(leave blank to keep existing key)' : '*'}
                </label>
                <Input
                  type="password"
                  value={aiApiKey}
                  onChange={(e) => setAiApiKey(e.target.value)}
                  placeholder={aiConfig?.hasApiKey ? '••••••••••••••••' : 'Paste your Gemini / Perplexity / OpenAI key'}
                />
              </div>
              {aiProvider === 'OpenAI' && (
                <div>
                  <label className="mb-1 block text-xs font-medium">Custom Base URL (optional)</label>
                  <Input value={aiBaseUrl} onChange={(e) => setAiBaseUrl(e.target.value)} placeholder="https://api.openai.com/v1" />
                </div>
              )}
            </div>
            <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={enableAiWebSearch}
                onChange={(e) => setEnableAiWebSearch(e.target.checked)}
              />
              <span>Enable AI web search on the Jobs page (pulls live postings across LinkedIn, Naukri, Indeed &amp; career pages)</span>
            </label>
            <div className="flex justify-end">
              <Button type="submit" disabled={savingAi}>
                {savingAi ? 'Saving...' : 'Save AI Settings'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Follow-up Defaults</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <label className="block text-xs font-medium">Default Follow-up Interval (days)</label>
            <div className="flex gap-2">
              <Input type="number" min={1} max={60} value={intervalDays} onChange={(e) => setIntervalDays(e.target.value)} />
              <Button onClick={saveFollowUpInterval} disabled={!profile}>Save</Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Appearance</CardTitle></CardHeader>
          <CardContent className="flex items-center justify-between">
            <span className="text-sm">Current theme: <strong className="capitalize">{theme}</strong></span>
            <Button variant="outline" onClick={toggleTheme}>
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
              Switch to {theme === 'light' ? 'Dark' : 'Light'}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
