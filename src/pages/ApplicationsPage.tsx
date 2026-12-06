import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpDown,
  CalendarPlus,
  Kanban,
  Mail,
  Plus,
  Search,
  Send,
  Table2,
  UserPlus,
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import {
  useApplicationDetail,
  useApplications,
  useAttachContact,
  useContacts,
  useUpdateApplicationContactStatus,
  useUpdateApplicationStatus,
} from '@/api/hooks';
import { api } from '@/api/client';
import { ApplicationStatusBadge, ContactOutreachBadge } from '@/components/shared/StatusBadge';
import { EmailComposerModal } from '@/components/shared/EmailComposerModal';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
  EmptyState,
  Input,
  Select,
  Textarea,
} from '@/components/ui/Primitives';
import { useToast } from '@/contexts/AppContexts';
import { formatLocalDate, formatLocalDateTime, formatRelativeTime, formatStatusLabel } from '@/lib/utils';
import {
  APPLICATION_STATUSES,
  type ApplicationStatus,
  type ContactOutreachStatus,
} from '@/types/api';

const CONTACT_STATUSES: ContactOutreachStatus[] = [
  'NotContacted',
  'Drafted',
  'EmailSent',
  'AwaitingReply',
  'Replied',
  'Referred',
  'Declined',
  'NoResponse',
  'Bounced',
];

export function ApplicationsPage() {
  const [view, setView] = useState<'table' | 'kanban'>('table');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortBy, setSortBy] = useState('LastActivityAt');
  const [sortDesc, setSortDesc] = useState(true);
  const [page, setPage] = useState(1);

  const { data, isLoading } = useApplications({
    search,
    status: view === 'table' ? statusFilter : undefined,
    sortBy,
    sortDesc,
    page: view === 'table' ? page : 1,
    pageSize: view === 'table' ? 15 : 100,
  });

  const updateStatus = useUpdateApplicationStatus();
  const { toast } = useToast();

  const toggleSort = (col: string) => {
    if (sortBy === col) setSortDesc((d) => !d);
    else {
      setSortBy(col);
      setSortDesc(true);
    }
  };

  const handleQuickStatus = async (id: string, status: ApplicationStatus) => {
    try {
      await updateStatus.mutateAsync({ id, status });
      toast({ title: `Moved to ${formatStatusLabel(status)}`, variant: 'success' });
    } catch (err: any) {
      toast({ title: 'Update failed', description: err.message, variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Applications</h1>
          <p className="text-sm text-muted-foreground">Track referral progress separately from individual contact outreach</p>
        </div>
        <div className="flex items-center gap-2 rounded-lg border bg-card p-1">
          <Button variant={view === 'table' ? 'default' : 'ghost'} size="sm" onClick={() => setView('table')}>
            <Table2 className="h-3.5 w-3.5" /> Table
          </Button>
          <Button variant={view === 'kanban' ? 'default' : 'ghost'} size="sm" onClick={() => setView('kanban')}>
            <Kanban className="h-3.5 w-3.5" /> Kanban
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Search company, role, or job ID..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
        {view === 'table' && (
          <Select className="w-48" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All Statuses</option>
            {APPLICATION_STATUSES.map((s) => (
              <option key={s} value={s}>{formatStatusLabel(s)}</option>
            ))}
          </Select>
        )}
      </div>

      {isLoading ? (
        <div className="py-12 text-center text-sm text-muted-foreground">Loading applications...</div>
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          title="No applications found"
          description="Create a job opportunity first to automatically initialize an application."
          action={<Link to="/jobs"><Button>Go to Jobs</Button></Link>}
        />
      ) : view === 'table' ? (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-muted/40 text-xs font-medium text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">
                    <button type="button" onClick={() => toggleSort('company')} className="inline-flex items-center gap-1 hover:text-foreground">
                      Company &amp; Role <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3">
                    <button type="button" onClick={() => toggleSort('status')} className="inline-flex items-center gap-1 hover:text-foreground">
                      Status <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3">Contacts</th>
                  <th className="px-4 py-3">Threads</th>
                  <th className="px-4 py-3">
                    <button type="button" onClick={() => toggleSort('lastActivityAt')} className="inline-flex items-center gap-1 hover:text-foreground">
                      Last Activity <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data.items.map((a) => (
                  <tr key={a.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3">
                      <Link to={`/applications/${a.id}`} className="font-semibold hover:text-primary hover:underline">
                        {a.jobTitle}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {a.companyName} {a.externalJobId ? `· ${a.externalJobId}` : ''}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <Select
                        className="h-8 w-44 text-xs"
                        value={a.status}
                        onChange={(e) => handleQuickStatus(a.id, e.target.value as ApplicationStatus)}
                      >
                        {APPLICATION_STATUSES.map((s) => (
                          <option key={s} value={s}>{formatStatusLabel(s)}</option>
                        ))}
                      </Select>
                    </td>
                    <td className="px-4 py-3 text-xs">{a.contactCount}</td>
                    <td className="px-4 py-3 text-xs">{a.threadCount}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{formatRelativeTime(a.lastActivityAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <Link to={`/applications/${a.id}`}>
                        <Button variant="outline" size="sm">Open</Button>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {data.totalPages > 1 && (
            <div className="flex items-center justify-between border-t px-4 py-3 text-xs text-muted-foreground">
              <span>Page {data.page} of {data.totalPages}</span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Prev</Button>
                <Button variant="outline" size="sm" disabled={page >= data.totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
              </div>
            </div>
          )}
        </Card>
      ) : (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {APPLICATION_STATUSES.map((colStatus) => {
            const items = data.items.filter((a) => a.status === colStatus);
            return (
              <div key={colStatus} className="w-72 shrink-0 rounded-xl border bg-muted/30 p-3">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-semibold">{formatStatusLabel(colStatus)}</span>
                  <Badge className="bg-background">{items.length}</Badge>
                </div>
                <div className="space-y-2.5">
                  {items.map((a) => (
                    <Card key={a.id} className="p-3 shadow-xs">
                      <p className="text-[11px] font-semibold text-primary">{a.companyName}</p>
                      <Link to={`/applications/${a.id}`} className="mt-0.5 block text-xs font-semibold hover:underline">
                        {a.jobTitle}
                      </Link>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>{a.contactCount} contacts · {a.threadCount} threads</span>
                        <span>{formatRelativeTime(a.lastActivityAt)}</span>
                      </div>
                    </Card>
                  ))}
                  {items.length === 0 && (
                    <p className="py-6 text-center text-[11px] text-muted-foreground">Empty</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function ApplicationDetailPage() {
  const { id } = useParams();
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data, isLoading } = useApplicationDetail(id);
  const { data: contactsPage } = useContacts({ pageSize: 100 });
  const updateStatus = useUpdateApplicationStatus();
  const attachContact = useAttachContact();
  const updateContactStatus = useUpdateApplicationContactStatus();

  const [attachOpen, setAttachOpen] = useState(false);
  const [selectedContactId, setSelectedContactId] = useState('');
  const [composeOpen, setComposeOpen] = useState(false);
  const [composeContactId, setComposeContactId] = useState<string | undefined>(undefined);
  const [followUpOpen, setFollowUpOpen] = useState(false);
  const [fuTitle, setFuTitle] = useState('');
  const [fuDue, setFuDue] = useState(() => new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10));
  const [noteText, setNoteText] = useState('');

  if (isLoading) return <div className="p-8 text-center text-sm text-muted-foreground">Loading application...</div>;
  if (!data) return <EmptyState title="Application not found" description="It may have been deleted." />;

  const { summary, job, contacts, statusHistory, emailThreads, followUps, notes } = data;

  const handleAttach = async () => {
    if (!selectedContactId) return;
    try {
      await attachContact.mutateAsync({ applicationId: summary.id, contactId: selectedContactId });
      toast({ title: 'Contact linked to application', variant: 'success' });
      setAttachOpen(false);
      setSelectedContactId('');
    } catch (err: any) {
      toast({ title: 'Could not attach contact', description: err.message, variant: 'destructive' });
    }
  };

  const handleCreateFollowUp = async () => {
    if (!fuTitle.trim()) return;
    try {
      await api.post('/api/followups', {
        applicationId: summary.id,
        title: fuTitle,
        dueAt: new Date(fuDue).toISOString(),
      });
      qc.invalidateQueries({ queryKey: ['application', summary.id] });
      qc.invalidateQueries({ queryKey: ['followups'] });
      toast({ title: 'Follow-up scheduled', variant: 'success' });
      setFollowUpOpen(false);
      setFuTitle('');
    } catch (err: any) {
      toast({ title: 'Failed to create follow-up', description: err.message, variant: 'destructive' });
    }
  };

  const handleAddNote = async () => {
    if (!noteText.trim()) return;
    await api.post('/api/applications/notes', { applicationId: summary.id, jobId: job.id, content: noteText });
    setNoteText('');
    qc.invalidateQueries({ queryKey: ['application', summary.id] });
    toast({ title: 'Note saved', variant: 'success' });
  };

  return (
    <div className="space-y-6">
      <Link to="/applications" className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Applications
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-primary">{job.companyName}</p>
          <h1 className="text-2xl font-bold tracking-tight">{job.title}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <ApplicationStatusBadge status={summary.status} />
            {job.externalJobId && <Badge>ID: {job.externalJobId}</Badge>}
            {job.location && <Badge>{job.location}</Badge>}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            className="w-48"
            value={summary.status}
            onChange={(e) => updateStatus.mutate({ id: summary.id, status: e.target.value as ApplicationStatus })}
          >
            {APPLICATION_STATUSES.map((s) => (
              <option key={s} value={s}>{formatStatusLabel(s)}</option>
            ))}
          </Select>
          <Button variant="outline" onClick={() => setAttachOpen(true)}>
            <UserPlus className="h-4 w-4" /> Link Contact
          </Button>
          <Button variant="outline" onClick={() => setFollowUpOpen(true)}>
            <CalendarPlus className="h-4 w-4" /> Add Follow-up
          </Button>
          <Button
            onClick={() => {
              setComposeContactId(contacts[0]?.contactId);
              setComposeOpen(true);
            }}
          >
            <Send className="h-4 w-4" /> Compose Referral Email
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left 2 columns: Contacts, Threads, Follow-ups */}
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Referral Contacts ({contacts.length})</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => setAttachOpen(true)}>
                <Plus className="h-3.5 w-3.5" /> Add
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {contacts.length === 0 ? (
                <p className="text-xs text-muted-foreground py-3">No contacts linked yet. Link a referrer or recruiter to start outreach.</p>
              ) : (
                contacts.map((c) => (
                  <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3">
                    <div>
                      <p className="text-sm font-semibold">{c.contactName}</p>
                      <p className="text-xs text-muted-foreground">
                        {c.designation || c.relationshipType} · {c.contactEmail}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Select
                        className="h-8 w-36 text-xs"
                        value={c.outreachStatus}
                        onChange={(e) =>
                          updateContactStatus.mutate({
                            applicationId: summary.id,
                            contactId: c.contactId,
                            outreachStatus: e.target.value as ContactOutreachStatus,
                          })
                        }
                      >
                        {CONTACT_STATUSES.map((st) => (
                          <option key={st} value={st}>{formatStatusLabel(st)}</option>
                        ))}
                      </Select>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setComposeContactId(c.contactId);
                          setComposeOpen(true);
                        }}
                      >
                        <Mail className="h-3.5 w-3.5" /> Email
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Email Conversations ({emailThreads.length})</CardTitle></CardHeader>
            <CardContent className="space-y-2.5">
              {emailThreads.length === 0 ? (
                <p className="text-xs text-muted-foreground py-3">No outreach threads yet for this application.</p>
              ) : (
                emailThreads.map((t) => (
                  <Link
                    key={t.id}
                    to={`/inbox?thread=${t.id}`}
                    className="block rounded-lg border p-3 transition-colors hover:bg-accent/50"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold">{t.subject}</span>
                      <span className="text-[11px] text-muted-foreground">{formatLocalDateTime(t.lastMessageAt)}</span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {t.contactName || t.contactEmail} · {t.messageCount} message(s) · {t.status}
                    </p>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Notes</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="flex gap-2">
                <Textarea rows={2} value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="Add referral or interview preparation notes..." />
                <Button onClick={handleAddNote} disabled={!noteText.trim()}>Save</Button>
              </div>
              {notes.map((n) => (
                <div key={n.id} className="rounded-lg bg-muted/50 p-3 text-xs">
                  <p className="whitespace-pre-wrap">{n.content}</p>
                  <p className="mt-1 text-[10px] text-muted-foreground">{formatLocalDateTime(n.createdAt)}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Right column: Status History & Follow-ups */}
        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle>Follow-ups ({followUps.length})</CardTitle></CardHeader>
            <CardContent className="space-y-2.5">
              {followUps.length === 0 ? (
                <p className="text-xs text-muted-foreground">No follow-ups scheduled.</p>
              ) : (
                followUps.map((f) => (
                  <div key={f.id} className="rounded-lg border p-3 text-xs">
                    <p className="font-semibold">{f.title}</p>
                    <p className="mt-1 text-muted-foreground">
                      Due: {formatLocalDate(f.dueAt)} · <strong>{f.status}</strong>
                    </p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Status Timeline</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {statusHistory.map((h) => (
                <div key={h.id} className="border-l-2 border-primary/40 pl-3 text-xs">
                  <p className="font-semibold">{formatStatusLabel(h.toStatus)}</p>
                  {h.reason && <p className="text-muted-foreground">{h.reason}</p>}
                  <p className="text-[10px] text-muted-foreground mt-0.5">{formatLocalDateTime(h.changedAt)}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={attachOpen} onClose={() => setAttachOpen(false)} title="Link Contact to Application" maxWidth="max-w-md">
        <div className="space-y-4">
          <Select value={selectedContactId} onChange={(e) => setSelectedContactId(e.target.value)}>
            <option value="">Choose a contact...</option>
            {contactsPage?.items.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.companyName} — {c.designation || c.relationshipType})
              </option>
            ))}
          </Select>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setAttachOpen(false)}>Cancel</Button>
            <Button onClick={handleAttach} disabled={!selectedContactId || attachContact.isPending}>Link Contact</Button>
          </div>
        </div>
      </Dialog>

      <Dialog open={followUpOpen} onClose={() => setFollowUpOpen(false)} title="Schedule Follow-up Reminder" maxWidth="max-w-md">
        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium">Reminder Title *</label>
            <Input value={fuTitle} onChange={(e) => setFuTitle(e.target.value)} placeholder={`Follow up on ${job.title}`} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Due Date *</label>
            <Input type="date" value={fuDue} onChange={(e) => setFuDue(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setFollowUpOpen(false)}>Cancel</Button>
            <Button onClick={handleCreateFollowUp} disabled={!fuTitle.trim()}>Create Reminder</Button>
          </div>
        </div>
      </Dialog>

      <EmailComposerModal
        open={composeOpen}
        onClose={() => setComposeOpen(false)}
        defaultApplicationId={summary.id}
        defaultContactId={composeContactId}
      />
    </div>
  );
}
