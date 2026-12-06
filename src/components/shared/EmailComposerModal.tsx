import { useEffect, useState } from 'react';
import { Eye, Paperclip, Plus, RefreshCw, Save, Send, Sparkles, X } from 'lucide-react';
import { Badge, Button, Dialog, Input, Select, Textarea } from '@/components/ui/Primitives';
import {
  useApplications,
  useAttachContact,
  useContacts,
  useCreateContact,
  useEmailAccounts,
  useGenerateAiEmail,
  useResumes,
  useSendEmail,
} from '@/api/hooks';
import { api } from '@/api/client';
import { TailorResumeDiffModal } from '@/components/shared/TailorResumeDiffModal';
import { useToast } from '@/contexts/AppContexts';
import type { Contact, EmailTone, EmailType, TailorResumeResponse, TemporaryResumeDto } from '@/types/api';

const EMAIL_TYPES: { value: EmailType; label: string }[] = [
  { value: 'ReferralRequest', label: 'Referral Request' },
  { value: 'EmployeeReferralRequest', label: 'Employee Referral Request' },
  { value: 'RecruiterOutreach', label: 'Recruiter Outreach' },
  { value: 'ColdOutreach', label: 'Cold Outreach' },
  { value: 'FollowUp', label: 'Follow-Up' },
  { value: 'ThankYou', label: 'Thank-You Email' },
  { value: 'ApplicationStatusInquiry', label: 'Application Status Inquiry' },
];

const EMAIL_TONES: EmailTone[] = ['Professional', 'Warm', 'Concise', 'Enthusiastic', 'Formal'];

export function EmailComposerModal({
  open,
  onClose,
  defaultApplicationId,
  defaultContactId,
  selectedContacts,
  defaultEmailType = 'ReferralRequest',
  onSent,
}: {
  open: boolean;
  onClose: () => void;
  defaultApplicationId?: string;
  defaultContactId?: string;
  selectedContacts?: Contact[];
  defaultEmailType?: EmailType;
  onSent?: (threadId: string) => void;
}) {
  const { data: appsPage } = useApplications({ pageSize: 100 });
  const { data: contactsPage } = useContacts({ pageSize: 100 });
  const { data: accounts = [] } = useEmailAccounts();
  const { data: resumes = [] } = useResumes();

  const generateAi = useGenerateAiEmail();
  const sendEmail = useSendEmail();
  const createContact = useCreateContact();
  const attachContact = useAttachContact();
  const { toast } = useToast();

  const [applicationId, setApplicationId] = useState(defaultApplicationId || '');
  const [contactId, setContactId] = useState(defaultContactId || '');
  const [batchRecipients, setBatchRecipients] = useState<Contact[]>([]);
  const [emailAccountId, setEmailAccountId] = useState('');
  const [resumeVersionId, setResumeVersionId] = useState('');
  const [attachResume, setAttachResume] = useState(false);
  const [emailType, setEmailType] = useState<EmailType>(defaultEmailType);
  const [tone, setTone] = useState<EmailTone>('Professional');
  const [customInstructions, setCustomInstructions] = useState('');
  const [subject, setSubject] = useState('');
  const [bodyText, setBodyText] = useState('');
  const [generationId, setGenerationId] = useState<string | null>(null);
  const [highlightedSkills, setHighlightedSkills] = useState<string[]>([]);
  const [previewMode, setPreviewMode] = useState(false);
  const [previewRecipientIdx, setPreviewRecipientIdx] = useState(0);
  const [createFollowUp, setCreateFollowUp] = useState(true);
  const [followUpDays, setFollowUpDays] = useState(4);
  const [sendingBatch, setSendingBatch] = useState(false);

  const [tempResume, setTempResume] = useState<TemporaryResumeDto | null>(null);
  const [tailorOpen, setTailorOpen] = useState(false);
  const [tailorLoading, setTailorLoading] = useState(false);
  const [tailorData, setTailorData] = useState<TailorResumeResponse | null>(null);
  const [tailoredReviewedKey, setTailoredReviewedKey] = useState<string | null>(null);
  const [sendAfterTailor, setSendAfterTailor] = useState(false);

  const [quickContactOpen, setQuickContactOpen] = useState(false);
  const [qcName, setQcName] = useState('');
  const [qcEmail, setQcEmail] = useState('');
  const [qcDesignation, setQcDesignation] = useState('');

  const activeAccounts = accounts.filter((a) => a.isActive);
  const allVersions = resumes.flatMap((r) =>
    r.versions.map((v) => ({ ...v, resumeTitle: r.title }))
  );

  useEffect(() => {
    if (defaultApplicationId) setApplicationId(defaultApplicationId);
    if (defaultContactId) setContactId(defaultContactId);
    if (defaultEmailType) setEmailType(defaultEmailType);
    if (selectedContacts && selectedContacts.length > 0) {
      setBatchRecipients(selectedContacts);
      setContactId(selectedContacts[0].id);
    } else {
      setBatchRecipients([]);
    }
  }, [defaultApplicationId, defaultContactId, selectedContacts, defaultEmailType, open]);

  useEffect(() => {
    if (!emailAccountId && activeAccounts.length > 0) {
      setEmailAccountId(activeAccounts[0].id);
    }
    if (!resumeVersionId && allVersions.length > 0) {
      setResumeVersionId(allVersions[0].id);
    }
  }, [activeAccounts, allVersions, emailAccountId, resumeVersionId]);

  // Clear stale tailored copy when changing application, resume version, or reopening modal
  useEffect(() => {
    setTempResume(null);
    setTailorData(null);
    setTailoredReviewedKey(null);
    setSendAfterTailor(false);
  }, [applicationId, resumeVersionId, open]);

  const normalizeTemplatePlaceholders = (text: string, primary?: Contact) => {
    if (!primary || batchRecipients.length <= 1) return text;
    let out = text;
    const fullEscaped = primary.name.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const first = primary.name.trim().split(/\s+/)[0];
    const firstEscaped = first.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (fullEscaped) {
      out = out.replace(new RegExp(`\\b${fullEscaped}\\b`, 'gi'), '{{FirstName}}');
    }
    if (firstEscaped && first.length >= 2) {
      out = out.replace(new RegExp(`\\b${firstEscaped}\\b`, 'gi'), '{{FirstName}}');
    }
    return out;
  };

  const handleGenerate = async (section?: string) => {
    try {
      const multiNote =
        batchRecipients.length > 1
          ? 'Use {{FirstName}} as the greeting placeholder (e.g., "Hi {{FirstName}},") and keep the body general enough for any recipient at the company without naming one specific recipient.'
          : '';
      const combinedInstructions = [multiNote, customInstructions].filter(Boolean).join(' ').trim();

      const res = await generateAi.mutateAsync({
        applicationId: applicationId || undefined,
        contactId: (batchRecipients[0]?.id || contactId) || undefined,
        resumeVersionId: resumeVersionId || undefined,
        emailType,
        tone,
        sectionToRegenerate: section,
        existingSubject: subject || undefined,
        existingBody: bodyText || undefined,
        customInstructions: combinedInstructions || undefined,
      });
      const normalizedSubject = normalizeTemplatePlaceholders(res.subject, batchRecipients[0]);
      const normalizedBody = normalizeTemplatePlaceholders(res.body, batchRecipients[0]);
      setSubject(normalizedSubject);
      setBodyText(normalizedBody);
      setGenerationId(res.generationId);
      setHighlightedSkills(res.highlightedSkills);
      toast({
        title: section ? `Regenerated ${section}` : 'AI email template built',
        description: `Model: ${res.modelUsed}`,
      });
    } catch (err: any) {
      toast({ title: 'AI generation failed', description: err.message, variant: 'destructive' });
    }
  };

  // Auto-build template when opened from Referral Agent with selected recipients
  useEffect(() => {
    if (open && selectedContacts && selectedContacts.length > 0 && applicationId && !bodyText) {
      handleGenerate();
    }
  }, [open, selectedContacts, applicationId]);

  const handleSaveDraft = async () => {
    if (!generationId) {
      toast({ title: 'Generate or enter draft content first', variant: 'destructive' });
      return;
    }
    await api.post('/api/ai/drafts', { generationId, subject, body: bodyText });
    toast({ title: 'Draft saved', variant: 'success' });
  };

  const personalizeTextForRecipient = (templateText: string, recipient: Contact, primaryRecipient?: Contact) => {
    const recipientFirst = recipient.name.trim().split(/\s+/)[0] || recipient.name;
    let out = templateText
      .replace(/\{\{\s*FirstName\s*\}\}/gi, recipientFirst)
      .replace(/\{\{\s*FullName\s*\}\}/gi, recipient.name.trim())
      .replace(/\{\{\s*RecipientName\s*\}\}/gi, recipientFirst)
      .replace(/\{\{\s*Company\s*\}\}/gi, recipient.companyName || '');

    if (primaryRecipient && recipient.id !== primaryRecipient.id) {
      const primaryFull = primaryRecipient.name.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const primaryFirst = primaryRecipient.name.trim().split(/\s+/)[0];
      const primaryFirstEscaped = primaryFirst.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (primaryFull) {
        out = out.replace(new RegExp(`\\b${primaryFull}\\b`, 'gi'), recipient.name.trim());
      }
      if (primaryFirstEscaped && primaryFirst.length >= 2) {
        out = out.replace(new RegExp(`\\b${primaryFirstEscaped}\\b`, 'gi'), recipientFirst);
      }
    }
    return out;
  };

  const openTailorPreview = async (autoSendOnFinish = false) => {
    if (!resumeVersionId) {
      toast({ title: 'Select a resume version first', variant: 'destructive' });
      return;
    }
    setSendAfterTailor(autoSendOnFinish);
    setTailorOpen(true);
    setTailorLoading(true);
    try {
      const res = await api.post<TailorResumeResponse>('/api/ai/tailor-resume', {
        applicationId: applicationId || null,
        resumeVersionId,
      });
      setTailorData(res);
    } catch (err: any) {
      toast({ title: 'Could not tailor resume for JD', description: err.message, variant: 'destructive' });
      setTailorOpen(false);
      setSendAfterTailor(false);
    } finally {
      setTailorLoading(false);
    }
  };

  const executeSend = async (tempOverride?: TemporaryResumeDto | null) => {
    const targets: Contact[] =
      batchRecipients.length > 0
        ? batchRecipients
        : (contactsPage?.items.filter((c) => c.id === contactId) ?? []);

    if (!emailAccountId || !applicationId || targets.length === 0) {
      toast({ title: 'Select an email account, application, and at least one contact', variant: 'destructive' });
      return;
    }
    if (!subject.trim() || !bodyText.trim()) {
      toast({ title: 'Subject and email body are required', variant: 'destructive' });
      return;
    }

    const activeTemp = tempOverride !== undefined ? tempOverride : tempResume;
    setSendingBatch(true);
    let sentCount = 0;
    let lastThreadId = '';
    const errors: string[] = [];

    for (const recipient of targets) {
      try {
        const personalizedSubject = personalizeTextForRecipient(subject, recipient, targets[0]);
        const personalizedBody = personalizeTextForRecipient(bodyText, recipient, targets[0]);
        const detail = await sendEmail.mutateAsync({
          emailAccountId,
          applicationId,
          contactId: recipient.id,
          subject: personalizedSubject,
          bodyText: personalizedBody,
          resumeVersionId: attachResume ? resumeVersionId || null : null,
          attachResume,
          createFollowUpReminder: createFollowUp,
          followUpAfterDays: followUpDays,
          tempResumeId: attachResume && activeTemp ? activeTemp.tempResumeId : null,
          probeGroupId: recipient.probeGroupId || null,
        });
        sentCount++;
        lastThreadId = detail.summary.id;
      } catch (err: any) {
        errors.push(`${recipient.name}: ${err.message}`);
      }
    }

    setSendingBatch(false);
    if (sentCount > 0) {
      toast({
        title: `Sent ${sentCount} referral email(s) via Gmail`,
        description: errors.length > 0 ? `Skipped: ${errors.join('; ')}` : undefined,
        variant: 'success',
      });
      if (lastThreadId) onSent?.(lastThreadId);
      onClose();
    } else {
      toast({ title: 'Failed to send email', description: errors.join('; '), variant: 'destructive' });
    }
  };

  const handleSend = async () => {
    const pairKey = `${applicationId}:${resumeVersionId}`;
    if (attachResume && resumeVersionId && applicationId && tailoredReviewedKey !== pairKey) {
      await openTailorPreview(true);
      return;
    }
    await executeSend();
  };

  const selectedContact = batchRecipients[0] ?? contactsPage?.items.find((c) => c.id === contactId);
  const selectedAccount = activeAccounts.find((a) => a.id === emailAccountId);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="AI Referral Email Composer"
      description="Grounded in your profile, resume, and target job details."
      maxWidth="max-w-4xl"
    >
      <div className="space-y-4">
        {activeAccounts.length === 0 && (
          <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
            No active Gmail account connected. Connect one in <strong>Settings → Connected Email Accounts</strong> before sending.
          </div>
        )}

        {batchRecipients.length > 0 && (
          <div className="rounded-lg border bg-primary/5 p-3 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold">Selected Recipients ({batchRecipients.length})</p>
              {batchRecipients.some((r) => Boolean(r.probeGroupId)) && (
                <span className="text-[11px] text-muted-foreground">
                  Multi-pattern probe active: bounces auto-trash from Gmail and stay hidden from Inbox
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {batchRecipients.map((r) => (
                <Badge key={r.id} className="bg-card gap-1 pr-1.5">
                  <span>{r.name} &lt;{r.email}&gt;</span>
                  {batchRecipients.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setBatchRecipients((prev) => prev.filter((x) => x.id !== r.id))}
                      className="rounded hover:bg-muted p-0.5"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </Badge>
              ))}
            </div>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium">From Account *</label>
            <Select value={emailAccountId} onChange={(e) => setEmailAccountId(e.target.value)}>
              <option value="">Select account...</option>
              {activeAccounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.emailAddress} ({a.provider})
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Target Application *</label>
            <Select value={applicationId} onChange={(e) => setApplicationId(e.target.value)}>
              <option value="">Select application...</option>
              {appsPage?.items.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.companyName} — {a.jobTitle}
                </option>
              ))}
            </Select>
          </div>
          {batchRecipients.length === 0 && (
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-medium">Recipient Contact *</label>
                <button
                  type="button"
                  onClick={() => setQuickContactOpen((v) => !v)}
                  className="inline-flex items-center gap-0.5 text-[11px] font-medium text-primary hover:underline"
                >
                  <Plus className="h-3 w-3" /> Quick Add
                </button>
              </div>
              <Select value={contactId} onChange={(e) => setContactId(e.target.value)}>
                <option value="">Select contact...</option>
                {contactsPage?.items.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.companyName})
                  </option>
                ))}
              </Select>
            </div>
          )}
        </div>

        {quickContactOpen && (
          <div className="rounded-lg border bg-muted/40 p-3 space-y-2">
            <p className="text-xs font-semibold">Quick Add Referral Contact</p>
            <div className="grid gap-2 sm:grid-cols-3">
              <Input placeholder="Full Name *" value={qcName} onChange={(e) => setQcName(e.target.value)} />
              <Input type="email" placeholder="Email *" value={qcEmail} onChange={(e) => setQcEmail(e.target.value)} />
              <Input placeholder="Role (e.g. Staff Engineer)" value={qcDesignation} onChange={(e) => setQcDesignation(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setQuickContactOpen(false)}>Cancel</Button>
              <Button
                type="button"
                size="sm"
                disabled={!qcName.trim() || !qcEmail.trim() || createContact.isPending}
                onClick={async () => {
                  const targetApp = appsPage?.items.find((a) => a.id === applicationId);
                  try {
                    const created = await createContact.mutateAsync({
                      name: qcName.trim(),
                      email: qcEmail.trim(),
                      companyName: targetApp?.companyName || 'Target Company',
                      designation: qcDesignation.trim() || undefined,
                      relationshipType: 'Employee',
                    });
                    if (applicationId) {
                      await attachContact.mutateAsync({ applicationId, contactId: created.id }).catch(() => {});
                    }
                    setContactId(created.id);
                    setQcName('');
                    setQcEmail('');
                    setQcDesignation('');
                    setQuickContactOpen(false);
                    toast({ title: 'Contact created & selected', variant: 'success' });
                  } catch (err: any) {
                    toast({ title: 'Could not add contact', description: err.message, variant: 'destructive' });
                  }
                }}
              >
                Save &amp; Select
              </Button>
            </div>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium">Email Type</label>
            <Select value={emailType} onChange={(e) => setEmailType(e.target.value as EmailType)}>
              {EMAIL_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Tone</label>
            <Select value={tone} onChange={(e) => setTone(e.target.value as EmailTone)}>
              {EMAIL_TONES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Resume Context</label>
            <Select value={resumeVersionId} onChange={(e) => setResumeVersionId(e.target.value)}>
              <option value="">Default resume</option>
              {allVersions.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.resumeTitle} (v{v.versionNumber})
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 rounded-lg bg-muted/60 p-3">
          <Input
            className="flex-1 min-w-[200px] bg-card"
            placeholder="Optional instructions (e.g. mention shared alumni connection or Job ID)..."
            value={customInstructions}
            onChange={(e) => setCustomInstructions(e.target.value)}
          />
          <Button type="button" size="sm" onClick={() => handleGenerate()} disabled={generateAi.isPending}>
            <Sparkles className="h-3.5 w-3.5" />
            {generateAi.isPending ? 'Building Template...' : 'Generate with AI'}
          </Button>
          {bodyText && (
            <>
              <Button type="button" variant="outline" size="sm" onClick={() => handleGenerate('Opening')} disabled={generateAi.isPending}>
                <RefreshCw className="h-3 w-3" /> Opening
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => handleGenerate('Call to Action')} disabled={generateAi.isPending}>
                <RefreshCw className="h-3 w-3" /> CTA
              </Button>
            </>
          )}
        </div>

        {highlightedSkills.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-muted-foreground">Highlighted verified skills:</span>
            {highlightedSkills.map((s) => (
              <Badge key={s} className="bg-primary/10 text-primary border-primary/20">
                {s}
              </Badge>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between border-b pb-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {previewMode ? 'Live Email Preview' : 'Compose & Edit'}
          </span>
          <Button type="button" variant="ghost" size="sm" onClick={() => setPreviewMode((p) => !p)}>
            <Eye className="h-3.5 w-3.5" />
            {previewMode ? 'Back to Editor' : 'Live Preview'}
          </Button>
        </div>

        {previewMode ? (
          <div className="rounded-xl border bg-background p-5 space-y-3">
            {batchRecipients.length > 1 && (
              <div className="flex items-center gap-2 border-b pb-2.5">
                <span className="text-xs font-medium text-muted-foreground">Previewing for:</span>
                <Select
                  className="h-7 w-64 text-xs"
                  value={String(Math.min(previewRecipientIdx, batchRecipients.length - 1))}
                  onChange={(e) => setPreviewRecipientIdx(Number(e.target.value))}
                >
                  {batchRecipients.map((r, idx) => (
                    <option key={r.id} value={idx}>
                      {r.name} ({r.email})
                    </option>
                  ))}
                </Select>
              </div>
            )}
            {(() => {
              const previewTarget =
                batchRecipients[Math.min(previewRecipientIdx, Math.max(0, batchRecipients.length - 1))] ?? selectedContact;
              const previewSubj = previewTarget
                ? personalizeTextForRecipient(subject, previewTarget, batchRecipients[0])
                : subject;
              const previewBody = previewTarget
                ? personalizeTextForRecipient(bodyText, previewTarget, batchRecipients[0])
                : bodyText;
              return (
                <>
                  <div className="border-b pb-3 text-xs text-muted-foreground space-y-1">
                    <p><strong>From:</strong> {selectedAccount?.emailAddress || '—'}</p>
                    <p>
                      <strong>To:</strong>{' '}
                      {previewTarget ? `${previewTarget.name} <${previewTarget.email}>` : '—'}
                    </p>
                    <p className="text-sm font-semibold text-foreground pt-1">{previewSubj || '(No Subject)'}</p>
                  </div>
                  <div className="whitespace-pre-wrap text-sm leading-relaxed">{previewBody || '(Empty body)'}</div>
                </>
              );
            })()}
            {attachResume && resumeVersionId && (
              <div className="inline-flex items-center gap-1.5 rounded-md border bg-muted px-2.5 py-1 text-xs">
                <Paperclip className="h-3.5 w-3.5" />
                <span>{tempResume ? tempResume.fileName : allVersions.find((v) => v.id === resumeVersionId)?.fileName}</span>
                {tempResume && (
                  <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]">
                    JD-Tailored Temp
                  </Badge>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {batchRecipients.length > 1 && (
              <p className="text-[11px] text-muted-foreground">
                Use <code>{'{{FirstName}}'}</code> (or <code>{'{{FullName}}'}</code>) to insert each recipient&apos;s name automatically when sending.
              </p>
            )}
            <div>
              <label className="mb-1 block text-xs font-medium">Subject *</label>
              <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Referral inquiry: Role at Company" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Message Body *</label>
              <Textarea
                rows={10}
                value={bodyText}
                onChange={(e) => setBodyText(e.target.value)}
                placeholder="Write or generate a personalized referral outreach email..."
              />
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border bg-muted/30 px-3 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={attachResume}
                onChange={(e) => {
                  const next = e.target.checked;
                  setAttachResume(next);
                  const pairKey = `${applicationId}:${resumeVersionId}`;
                  if (next && resumeVersionId && applicationId && tailoredReviewedKey !== pairKey) {
                    openTailorPreview(false);
                  }
                }}
                className="rounded border-input"
              />
              <Paperclip className="h-3.5 w-3.5 text-muted-foreground" />
              <span>Attach selected resume</span>
            </label>

            {resumeVersionId && applicationId && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 px-2.5 text-[11px] bg-card"
                onClick={() => openTailorPreview(false)}
              >
                <Sparkles className="h-3 w-3 text-primary" />
                {tempResume ? 'Preview JD-Tailored Diff' : 'Tailor to JD & Preview'}
              </Button>
            )}

            {attachResume && tempResume && (
              <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px] dark:bg-emerald-950/60 dark:text-emerald-300">
                Temp Attached: {tempResume.fileName} (Original Unchanged)
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-2">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={createFollowUp}
                onChange={(e) => setCreateFollowUp(e.target.checked)}
              />
              <span>Create follow-up reminder in</span>
            </label>
            <Input
              type="number"
              min={1}
              max={60}
              value={followUpDays}
              onChange={(e) => setFollowUpDays(Number(e.target.value) || 4)}
              className="h-7 w-16 text-xs"
            />
            <span>days</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <Button type="button" variant="outline" size="sm" onClick={handleSaveDraft} disabled={!generationId}>
            <Save className="h-3.5 w-3.5" /> Save Draft
          </Button>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="button" onClick={handleSend} disabled={sendingBatch || sendEmail.isPending || activeAccounts.length === 0}>
              {sendingBatch || sendEmail.isPending ? (
                'Sending...'
              ) : (
                <>
                  <Send className="h-3.5 w-3.5" />{' '}
                  {batchRecipients.length > 1 ? `Send to ${batchRecipients.length} Recipients` : 'Send via Gmail'}
                </>
              )}
            </Button>
          </div>
        </div>
      </div>

      <TailorResumeDiffModal
        open={tailorOpen}
        onClose={() => {
          setTailorOpen(false);
          setSendAfterTailor(false);
        }}
        data={tailorData}
        loading={tailorLoading}
        onUseOriginal={() => {
          const pairKey = `${applicationId}:${resumeVersionId}`;
          setTempResume(null);
          setTailoredReviewedKey(pairKey);
          setAttachResume(true);
          setTailorOpen(false);
          if (sendAfterTailor) {
            setSendAfterTailor(false);
            executeSend(null);
          } else {
            toast({ title: 'Using original saved resume' });
          }
        }}
        onAccepted={(created) => {
          const pairKey = `${applicationId}:${resumeVersionId}`;
          setTempResume(created);
          setTailoredReviewedKey(pairKey);
          setAttachResume(true);
          setTailorOpen(false);
          if (sendAfterTailor) {
            setSendAfterTailor(false);
            executeSend(created);
          } else {
            toast({
              title: `Temporary resume ready: ${created.fileName}`,
              description: 'Attached to this outreach email while keeping your original saved resume untouched.',
              variant: 'success',
            });
          }
        }}
      />
    </Dialog>
  );
}
