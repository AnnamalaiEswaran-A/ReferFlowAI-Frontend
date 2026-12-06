import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlarmClock, CalendarClock, CheckCircle2, Plus, Sparkles } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useApplications, useFollowUps } from '@/api/hooks';
import { api } from '@/api/client';
import { EmailComposerModal } from '@/components/shared/EmailComposerModal';
import { Badge, Button, Card, Dialog, EmptyState, Input, Select, Textarea } from '@/components/ui/Primitives';
import { useToast } from '@/contexts/AppContexts';
import { formatLocalDate, formatStatusLabel } from '@/lib/utils';
import type { FollowUp } from '@/types/api';

export function FollowUpsPage() {
  const [filter, setFilter] = useState<'active' | 'overdue' | 'paused' | 'completed'>('active');
  const [createOpen, setCreateOpen] = useState(false);
  const [appId, setAppId] = useState('');
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [dueDate, setDueDate] = useState(() => new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10));
  const [composerTarget, setComposerTarget] = useState<{ applicationId: string; contactId?: string } | null>(null);

  const qc = useQueryClient();
  const { toast } = useToast();
  const { data: all = [], isLoading } = useFollowUps();
  const { data: appsPage } = useApplications({ pageSize: 100 });

  const filtered = all.filter((f) => {
    if (filter === 'overdue') return f.isOverdue;
    if (filter === 'paused') return f.status === 'PausedForReview';
    if (filter === 'completed') return f.status === 'Completed' || f.status === 'Cancelled';
    return f.status === 'Pending' || f.status === 'Snoozed';
  });

  const handleComplete = async (id: string) => {
    await api.post(`/api/followups/${id}/complete`);
    qc.invalidateQueries({ queryKey: ['followups'] });
    qc.invalidateQueries({ queryKey: ['dashboard'] });
    toast({ title: 'Follow-up marked complete', variant: 'success' });
  };

  const handleSnooze = async (f: FollowUp, days: number) => {
    const snoozeUntil = new Date(Date.now() + days * 86400000).toISOString();
    await api.post(`/api/followups/${f.id}/snooze`, { snoozeUntil });
    qc.invalidateQueries({ queryKey: ['followups'] });
    toast({ title: `Snoozed for ${days} days` });
  };

  const handleCreate = async () => {
    if (!appId || !title.trim()) return;
    try {
      await api.post('/api/followups', {
        applicationId: appId,
        title,
        notes: notes || null,
        dueAt: new Date(dueDate).toISOString(),
      });
      qc.invalidateQueries({ queryKey: ['followups'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      setCreateOpen(false);
      setTitle('');
      setNotes('');
      toast({ title: 'Follow-up reminder created', variant: 'success' });
    } catch (err: any) {
      toast({ title: 'Could not create reminder', description: err.message, variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Follow-ups</h1>
          <p className="text-sm text-muted-foreground">
            Manual approval required — ReferFlow never sends follow-up emails without your explicit action
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" /> New Reminder
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        {(
          [
            ['active', `Upcoming (${all.filter((f) => f.status === 'Pending' || f.status === 'Snoozed').length})`],
            ['overdue', `Overdue (${all.filter((f) => f.isOverdue).length})`],
            ['paused', `Paused on Reply (${all.filter((f) => f.status === 'PausedForReview').length})`],
            ['completed', 'Completed'],
          ] as const
        ).map(([key, label]) => (
          <Button key={key} size="sm" variant={filter === key ? 'default' : 'outline'} onClick={() => setFilter(key)}>
            {label}
          </Button>
        ))}
      </div>

      {isLoading ? (
        <div className="py-12 text-center text-sm text-muted-foreground">Loading follow-ups...</div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<CalendarClock className="h-6 w-6" />}
          title="No follow-ups in this view"
          description="Create a reminder from here or automatically when sending an outreach email."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((f) => (
            <Card key={f.id} className="p-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold">{f.title}</span>
                    {f.isOverdue && <Badge className="bg-rose-100 text-rose-800 border-rose-200">Overdue</Badge>}
                    {f.isAutoPausedOnReply && (
                      <Badge className="bg-amber-100 text-amber-800 border-amber-200">Recipient Replied — Review</Badge>
                    )}
                    <Badge>{formatStatusLabel(f.status)}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    <Link to={`/applications/${f.applicationId}`} className="font-medium text-primary hover:underline">
                      {f.companyName} — {f.jobTitle}
                    </Link>
                    {f.contactName ? ` · Contact: ${f.contactName}` : ''}
                    {' · '}Due: {formatLocalDate(f.dueAt)}
                  </p>
                  {f.notes && <p className="text-xs text-muted-foreground">{f.notes}</p>}
                </div>

                {f.status !== 'Completed' && f.status !== 'Cancelled' && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setComposerTarget({
                          applicationId: f.applicationId,
                          contactId: f.contactId || undefined,
                        })
                      }
                    >
                      <Sparkles className="h-3.5 w-3.5" /> Draft AI Follow-up
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => handleSnooze(f, 2)}>
                      <AlarmClock className="h-3.5 w-3.5" /> Snooze +2d
                    </Button>
                    <Button size="sm" onClick={() => handleComplete(f.id)}>
                      <CheckCircle2 className="h-3.5 w-3.5" /> Complete
                    </Button>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} title="Create Follow-up Reminder" maxWidth="max-w-md">
        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium">Application *</label>
            <Select value={appId} onChange={(e) => setAppId(e.target.value)}>
              <option value="">Select application...</option>
              {appsPage?.items.map((a) => (
                <option key={a.id} value={a.id}>{a.companyName} — {a.jobTitle}</option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Title *</label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Follow up on referral submission" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Due Date *</label>
            <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Notes</label>
            <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={!appId || !title.trim()}>Create</Button>
          </div>
        </div>
      </Dialog>

      <EmailComposerModal
        open={Boolean(composerTarget)}
        onClose={() => setComposerTarget(null)}
        defaultApplicationId={composerTarget?.applicationId}
        defaultContactId={composerTarget?.contactId}
        defaultEmailType="FollowUp"
      />
    </div>
  );
}
