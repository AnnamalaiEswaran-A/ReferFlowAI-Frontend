import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ExternalLink,
  Link2,
  Mail,
  Paperclip,
  RefreshCw,
  Send,
  Sparkles,
  Star,
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import {
  useApplications,
  useContacts,
  useEmailAccounts,
  useEmailThreadDetail,
  useEmailThreads,
  useReplyThread,
} from '@/api/hooks';
import { api } from '@/api/client';
import { EmailComposerModal } from '@/components/shared/EmailComposerModal';
import { Badge, Button, Card, Dialog, EmptyState, Input, Select, Textarea } from '@/components/ui/Primitives';
import { useToast } from '@/contexts/AppContexts';
import { cn, formatLocalDateTime, formatRelativeTime } from '@/lib/utils';

export function InboxPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const qc = useQueryClient();
  const { toast } = useToast();

  const [tab, setTab] = useState<'all' | 'matched' | 'failed' | 'unmatched' | 'important'>('matched');
  const [search, setSearch] = useState('');
  const [selectedThreadId, setSelectedThreadId] = useState<string | undefined>(
    searchParams.get('thread') || undefined
  );
  const [composeOpen, setComposeOpen] = useState(searchParams.get('compose') === '1');
  const [replyText, setReplyText] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [aiReplying, setAiReplying] = useState(false);

  // Match Unmatched Thread dialog state
  const [matchOpen, setMatchOpen] = useState(false);
  const [matchAppId, setMatchAppId] = useState('');
  const [matchContactId, setMatchContactId] = useState('');

  const { data: accounts = [] } = useEmailAccounts();
  const { data: threadsPage, isLoading } = useEmailThreads({
    unmatchedOnly: tab === 'unmatched' ? true : tab === 'matched' ? false : undefined,
    bouncedOnly: tab === 'failed' ? true : undefined,
    importantOnly: tab === 'important' ? true : undefined,
    search,
  });
  const { data: threadDetail } = useEmailThreadDetail(selectedThreadId);
  const { data: appsPage } = useApplications({ pageSize: 100 });
  const { data: contactsPage } = useContacts({ pageSize: 100 });
  const replyMutation = useReplyThread();

  useEffect(() => {
    const qThread = searchParams.get('thread');
    if (qThread) setSelectedThreadId(qThread);
    if (searchParams.get('compose') === '1') setComposeOpen(true);
  }, [searchParams]);

  useEffect(() => {
    if (!selectedThreadId && threadsPage?.items.length) {
      setSelectedThreadId(threadsPage.items[0].id);
    }
  }, [threadsPage, selectedThreadId]);

  useEffect(() => {
    setInternalNotes(threadDetail?.internalNotes || '');
  }, [threadDetail?.summary.id, threadDetail?.internalNotes]);

  // Auto-sync connected Gmail accounts when opening Inbox (silent)
  useEffect(() => {
    if (!accounts.some((a) => a.isActive)) return;
    api.post('/api/email/sync')
      .then(() => {
        qc.invalidateQueries({ queryKey: ['email-threads'] });
        qc.invalidateQueries({ queryKey: ['email-accounts'] });
      })
      .catch(() => {});
  }, [accounts.length]);

  const handleSync = async () => {
    setSyncing(true);
    try {
      const res = await api.post<{ newMessagesImported: number; unmatchedMessages: number }>('/api/email/sync');
      qc.invalidateQueries({ queryKey: ['email-threads'] });
      qc.invalidateQueries({ queryKey: ['email-accounts'] });
      toast({
        title: 'Sync complete',
        description: `Imported ${res.newMessagesImported} new message(s).`,
        variant: 'success',
      });
    } catch (err: any) {
      toast({ title: 'Sync failed', description: err.message, variant: 'destructive' });
    } finally {
      setSyncing(false);
    }
  };

  const handleSendReply = async () => {
    if (!selectedThreadId || !replyText.trim()) return;
    try {
      await replyMutation.mutateAsync({ threadId: selectedThreadId, bodyText: replyText });
      setReplyText('');
      toast({ title: 'Reply sent via Gmail', variant: 'success' });
    } catch (err: any) {
      toast({ title: 'Reply failed', description: err.message, variant: 'destructive' });
    }
  };

  const handleAiReply = async () => {
    if (!selectedThreadId) return;
    setAiReplying(true);
    try {
      const res = await api.post<{ body: string }>('/api/ai/generate-reply', {
        emailThreadId: selectedThreadId,
        tone: 'Professional',
      });
      setReplyText(res.body);
      toast({ title: 'AI reply drafted — review before sending' });
    } catch (err: any) {
      toast({ title: 'Could not generate AI reply', description: err.message, variant: 'destructive' });
    } finally {
      setAiReplying(false);
    }
  };

  const toggleImportant = async () => {
    if (!threadDetail) return;
    await api.patch(`/api/email/threads/${threadDetail.summary.id}`, {
      isImportant: !threadDetail.summary.isImportant,
    });
    qc.invalidateQueries({ queryKey: ['email-thread', threadDetail.summary.id] });
    qc.invalidateQueries({ queryKey: ['email-threads'] });
  };

  const saveNotes = async () => {
    if (!threadDetail) return;
    await api.patch(`/api/email/threads/${threadDetail.summary.id}`, { internalNotes });
    qc.invalidateQueries({ queryKey: ['email-thread', threadDetail.summary.id] });
    toast({ title: 'Thread notes saved', variant: 'success' });
  };

  const handleMatchThread = async () => {
    if (!threadDetail || !matchAppId || !matchContactId) return;
    try {
      await api.post(`/api/email/threads/${threadDetail.summary.id}/match`, {
        applicationId: matchAppId,
        contactId: matchContactId,
      });
      qc.invalidateQueries({ queryKey: ['email-threads'] });
      qc.invalidateQueries({ queryKey: ['email-thread', threadDetail.summary.id] });
      setMatchOpen(false);
      toast({ title: 'Conversation linked to application', variant: 'success' });
    } catch (err: any) {
      toast({ title: 'Match failed', description: err.message, variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Email Inbox</h1>
          <p className="text-sm text-muted-foreground">
            Connected: {accounts.filter((a) => a.isActive).map((a) => a.emailAddress).join(', ') || 'None'}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleSync} disabled={syncing}>
            <RefreshCw className={cn('h-4 w-4', syncing && 'animate-spin')} />
            {syncing ? 'Syncing...' : 'Sync Gmail'}
          </Button>
          <Button onClick={() => setComposeOpen(true)}>
            <Send className="h-4 w-4" /> New Outreach Email
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['matched', 'Matched'],
              ['failed', 'Failed'],
              ['all', 'All Threads'],
              ['unmatched', 'Unmatched Conversations'],
              ['important', 'Important'],
            ] as const
          ).map(([key, label]) => (
            <Button
              key={key}
              size="sm"
              variant={tab === key ? 'default' : 'outline'}
              onClick={() => {
                setTab(key);
                setSelectedThreadId(undefined);
              }}
            >
              {label}
            </Button>
          ))}
        </div>
        <Input
          className="w-64"
          placeholder="Search subject, contact, or company..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Thread list */}
        <Card className="lg:col-span-5 overflow-hidden flex flex-col max-h-[72vh]">
          <div className="divide-y overflow-y-auto">
            {isLoading ? (
              <p className="p-6 text-center text-xs text-muted-foreground">Loading threads...</p>
            ) : !threadsPage || threadsPage.items.length === 0 ? (
              <div className="p-6 text-center text-xs text-muted-foreground">No conversations in this view.</div>
            ) : (
              threadsPage.items.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setSelectedThreadId(t.id);
                    setSearchParams({ thread: t.id });
                  }}
                  className={cn(
                    'w-full p-4 text-left transition-colors hover:bg-accent/50',
                    selectedThreadId === t.id && 'bg-primary/5 border-l-2 border-l-primary'
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-semibold truncate">
                      {t.contactName || t.contactEmail || 'External Sender'}
                    </span>
                    <span className="text-[10px] text-muted-foreground shrink-0">{formatRelativeTime(t.lastMessageAt)}</span>
                  </div>
                  <p className="mt-1 truncate text-xs font-medium">{t.subject}</p>
                  {t.lastMessageSnippet && (
                    <p className="mt-1 line-clamp-1 text-[11px] text-muted-foreground">{t.lastMessageSnippet}</p>
                  )}
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {t.companyName && <Badge className="text-[10px]">{t.companyName}</Badge>}
                    {t.status === 'Bounced' && (
                      <Badge className="bg-red-100 text-red-700 border-red-300 text-[10px] dark:bg-red-950/70 dark:text-red-300">Bounced</Badge>
                    )}
                    {t.isUnmatched && t.status !== 'Bounced' && (
                      <Badge className="bg-amber-100 text-amber-800 border-amber-200 text-[10px]">Unmatched</Badge>
                    )}
                    {t.isImportant && <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />}
                  </div>
                </button>
              ))
            )}
          </div>
        </Card>

        {/* Thread detail */}
        <Card className="lg:col-span-7 flex flex-col max-h-[72vh]">
          {!threadDetail ? (
            <div className="flex flex-1 items-center justify-center p-12">
              <EmptyState icon={<Mail className="h-6 w-6" />} title="Select a conversation" description="View full chronological messages, attachments, and reply directly." />
            </div>
          ) : (
            <div className="flex flex-1 flex-col overflow-hidden">
              <div className="border-b p-4 space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold">{threadDetail.summary.subject}</h2>
                    <p className="text-xs text-muted-foreground">
                      {threadDetail.summary.companyName
                        ? `${threadDetail.summary.companyName} — ${threadDetail.summary.jobTitle}`
                        : 'Not yet linked to a job application'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button variant="ghost" size="sm" onClick={toggleImportant}>
                      <Star className={cn('h-4 w-4', threadDetail.summary.isImportant && 'fill-amber-400 text-amber-500')} />
                    </Button>
                    {threadDetail.externalGmailUrl && (
                      <a href={threadDetail.externalGmailUrl} target="_blank" rel="noreferrer">
                        <Button variant="outline" size="sm">
                          <ExternalLink className="h-3.5 w-3.5" /> Gmail
                        </Button>
                      </a>
                    )}
                  </div>
                </div>

                {threadDetail.summary.isUnmatched && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
                    <span className="inline-flex items-center gap-1.5">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      Unmatched conversation — never silently attached to the wrong job.
                    </span>
                    <Button size="sm" onClick={() => setMatchOpen(true)}>
                      <Link2 className="h-3.5 w-3.5" /> Link to Application
                    </Button>
                  </div>
                )}
              </div>

              {/* Messages */}
              <div className="flex-1 space-y-3 overflow-y-auto p-4">
                {threadDetail.messages.map((m) => (
                  <div
                    key={m.id}
                    className={cn(
                      'rounded-xl border p-4 text-sm',
                      m.direction === 'Outgoing'
                        ? 'ml-6 bg-primary/5 border-primary/20'
                        : 'mr-6 bg-card'
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2 text-xs">
                      <div>
                        <span className="font-semibold">{m.fromName || m.fromEmail}</span>
                        <span className="text-muted-foreground"> → {m.toName || m.toEmail}</span>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                        <Badge className="text-[10px]">{m.direction}</Badge>
                        <span>{formatLocalDateTime(m.sentAt)}</span>
                      </div>
                    </div>
                    <div className="mt-3 whitespace-pre-wrap text-sm leading-relaxed">{m.bodyText}</div>
                    {m.attachments.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {m.attachments.map((att) => (
                          <Badge key={att.id} className="bg-muted gap-1">
                            <Paperclip className="h-3 w-3" /> {att.fileName}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                ))}

                {/* Internal thread notes */}
                <div className="rounded-lg border bg-muted/30 p-3 space-y-2">
                  <label className="text-xs font-semibold text-muted-foreground">Internal Notes (Private)</label>
                  <div className="flex gap-2">
                    <Input value={internalNotes} onChange={(e) => setInternalNotes(e.target.value)} placeholder="Private notes on this conversation..." />
                    <Button size="sm" variant="outline" onClick={saveNotes}>Save Note</Button>
                  </div>
                </div>
              </div>

              {/* Reply Box */}
              <div className="border-t bg-muted/20 p-4 space-y-2.5">
                <Textarea
                  rows={3}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write a reply on this thread..."
                />
                <div className="flex items-center justify-between">
                  <Button type="button" variant="outline" size="sm" onClick={handleAiReply} disabled={aiReplying}>
                    <Sparkles className="h-3.5 w-3.5" /> {aiReplying ? 'Drafting...' : 'Generate AI Reply'}
                  </Button>
                  <Button type="button" size="sm" onClick={handleSendReply} disabled={!replyText.trim() || replyMutation.isPending}>
                    <Send className="h-3.5 w-3.5" /> {replyMutation.isPending ? 'Sending...' : 'Send Reply'}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </Card>
      </div>

      <Dialog open={matchOpen} onClose={() => setMatchOpen(false)} title="Match Conversation to Application" maxWidth="max-w-md">
        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium">Application *</label>
            <Select value={matchAppId} onChange={(e) => setMatchAppId(e.target.value)}>
              <option value="">Select application...</option>
              {appsPage?.items.map((a) => (
                <option key={a.id} value={a.id}>{a.companyName} — {a.jobTitle}</option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Contact *</label>
            <Select value={matchContactId} onChange={(e) => setMatchContactId(e.target.value)}>
              <option value="">Select contact...</option>
              {contactsPage?.items.map((c) => (
                <option key={c.id} value={c.id}>{c.name} ({c.email})</option>
              ))}
            </Select>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setMatchOpen(false)}>Cancel</Button>
            <Button onClick={handleMatchThread} disabled={!matchAppId || !matchContactId}>Confirm Match</Button>
          </div>
        </div>
      </Dialog>

      <EmailComposerModal
        open={composeOpen}
        onClose={() => {
          setComposeOpen(false);
          if (searchParams.get('compose')) setSearchParams({});
        }}
        onSent={(tid) => setSelectedThreadId(tid)}
      />
    </div>
  );
}
