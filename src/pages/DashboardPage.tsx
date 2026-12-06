import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  Clock,
  FolderKanban,
  Mail,
  MessageSquareReply,
  Percent,
  Send,
  Sparkles,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useDashboard } from '@/api/hooks';
import { StatCard } from '@/components/shared/StatCard';
import { ApplicationStatusBadge } from '@/components/shared/StatusBadge';
import { Card, CardContent, CardHeader, CardTitle, EmptyState, Select } from '@/components/ui/Primitives';
import { formatLocalDate, formatRelativeTime, formatStatusLabel } from '@/lib/utils';

const CHART_COLORS = ['#2563eb', '#0891b2', '#6366f1', '#8b5cf6', '#10b981', '#f59e0b', '#ef4444', '#64748b'];

export function DashboardPage() {
  const [rangePreset, setRangePreset] = useState<'all' | '7d' | '30d' | '90d'>('all');

  const { from, to } = useMemo(() => {
    if (rangePreset === 'all') return { from: undefined, to: undefined };
    const now = new Date();
    const days = rangePreset === '7d' ? 7 : rangePreset === '30d' ? 30 : 90;
    const start = new Date(now.getTime() - days * 86400000);
    return { from: start.toISOString(), to: now.toISOString() };
  }, [rangePreset]);

  const { data, isLoading, error } = useDashboard(from, to);

  if (isLoading) {
    return <div className="p-8 text-center text-sm text-muted-foreground">Loading live dashboard metrics...</div>;
  }

  if (error || !data) {
    return (
      <EmptyState
        title="Unable to load dashboard"
        description={(error as Error)?.message || 'Verify the API server is running.'}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground">Real-time outreach pipeline, responses, and follow-up telemetry</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">Date Range:</span>
          <Select className="w-40" value={rangePreset} onChange={(e) => setRangePreset(e.target.value as any)}>
            <option value="all">All Time</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="90d">Last 90 Days</option>
          </Select>
        </div>
      </div>

      {/* 10 Required KPI Stat Cards */}
      <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
        <StatCard label="Tracked Jobs" value={data.totalTrackedJobs} icon={<Briefcase className="h-4 w-4" />} />
        <StatCard label="Total Applications" value={data.totalApplications} icon={<FolderKanban className="h-4 w-4" />} />
        <StatCard label="Referral Emails Sent" value={data.referralEmailsSent} icon={<Send className="h-4 w-4" />} />
        <StatCard label="Replies Received" value={data.repliesReceived} icon={<MessageSquareReply className="h-4 w-4" />} accentClass="text-cyan-600 dark:text-cyan-400" />
        <StatCard label="Response Rate" value={`${data.responsePercentage}%`} icon={<Percent className="h-4 w-4" />} accentClass="text-primary" />
        <StatCard label="Pending Responses" value={data.pendingResponses} icon={<Clock className="h-4 w-4" />} />
        <StatCard label="Follow-ups Due" value={data.followUpsDue} icon={<CalendarClock className="h-4 w-4" />} accentClass={data.followUpsDue > 0 ? 'text-amber-600 dark:text-amber-400' : undefined} />
        <StatCard label="Referrals Confirmed" value={data.referralsConfirmed} icon={<CheckCircle2 className="h-4 w-4" />} accentClass="text-indigo-600 dark:text-indigo-400" />
        <StatCard label="Interviews" value={data.interviews} icon={<Sparkles className="h-4 w-4" />} accentClass="text-violet-600 dark:text-violet-400" />
        <StatCard label="Offers" value={data.offers} icon={<Award className="h-4 w-4" />} accentClass="text-emerald-600 dark:text-emerald-400" />
      </div>

      {/* Charts Row */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader><CardTitle>Application Status Distribution</CardTitle></CardHeader>
          <CardContent className="h-64">
            {data.statusDistribution.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-muted-foreground">No applications in range</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.statusDistribution.map((s) => ({ ...s, name: formatStatusLabel(s.label) }))}
                    dataKey="count"
                    nameKey="name"
                    innerRadius={48}
                    outerRadius={78}
                    paddingAngle={3}
                  >
                    {data.statusDistribution.map((_, idx) => (
                      <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-1">
          <CardHeader><CardTitle>Monthly Outreach Activity</CardTitle></CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.monthlyOutreachActivity}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.25} />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="emailsSent" name="Sent" fill="#2563eb" radius={[4, 4, 0, 0]} />
                <Bar dataKey="repliesReceived" name="Replies" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="lg:col-span-1">
          <CardHeader><CardTitle>Response Rate Trends (%)</CardTitle></CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.responseRateTrends}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.25} />
                <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line type="monotone" dataKey="responseRatePercent" name="Response %" stroke="#6366f1" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Bottom Operational Widgets */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Upcoming Follow-ups</CardTitle>
            <Link to="/follow-ups" className="text-xs text-primary hover:underline">View all</Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {data.upcomingFollowUps.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 text-center">No pending follow-ups.</p>
            ) : (
              data.upcomingFollowUps.map((f) => (
                <Link
                  key={f.id}
                  to={`/applications/${f.applicationId}`}
                  className="block rounded-lg border p-3 transition-colors hover:bg-accent/50"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-semibold line-clamp-1">{f.title}</p>
                    <span className={`shrink-0 text-[10px] font-medium ${f.isOverdue ? 'text-rose-600' : 'text-muted-foreground'}`}>
                      {f.isOverdue ? 'Overdue' : formatLocalDate(f.dueAt)}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-muted-foreground">{f.companyName} · {f.contactName || 'General'}</p>
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recently Updated Applications</CardTitle>
            <Link to="/applications" className="text-xs text-primary hover:underline">View all</Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {data.recentlyUpdatedApplications.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 text-center">No applications tracked yet.</p>
            ) : (
              data.recentlyUpdatedApplications.map((a) => (
                <Link
                  key={a.id}
                  to={`/applications/${a.id}`}
                  className="flex items-center justify-between gap-2 rounded-lg border p-3 transition-colors hover:bg-accent/50"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold">{a.jobTitle}</p>
                    <p className="truncate text-[11px] text-muted-foreground">{a.companyName} · {formatRelativeTime(a.lastActivityAt)}</p>
                  </div>
                  <ApplicationStatusBadge status={a.status} />
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Email Conversations</CardTitle>
            <Link to="/inbox" className="text-xs text-primary hover:underline">Open Inbox</Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {data.recentEmailConversations.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 text-center">No email threads synced yet.</p>
            ) : (
              data.recentEmailConversations.map((t) => (
                <Link
                  key={t.id}
                  to={`/inbox?thread=${t.id}`}
                  className="block rounded-lg border p-3 transition-colors hover:bg-accent/50"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold truncate">
                      <Mail className="h-3.5 w-3.5 text-primary shrink-0" />
                      {t.contactName || t.contactEmail || 'External Contact'}
                    </span>
                    <span className="text-[10px] text-muted-foreground shrink-0">{formatRelativeTime(t.lastMessageAt)}</span>
                  </div>
                  <p className="mt-1 truncate text-xs">{t.subject}</p>
                  {t.isUnmatched && (
                    <span className="mt-1 inline-block rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                      Unmatched Conversation
                    </span>
                  )}
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
