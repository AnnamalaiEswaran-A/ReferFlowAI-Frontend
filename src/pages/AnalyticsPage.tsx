import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useOutreachAnalytics } from '@/api/hooks';
import { StatCard } from '@/components/shared/StatCard';
import { Card, CardContent, CardHeader, CardTitle, EmptyState, Input, Select } from '@/components/ui/Primitives';
import { APPLICATION_STATUSES } from '@/types/api';
import { formatStatusLabel } from '@/lib/utils';

export function AnalyticsPage() {
  const [company, setCompany] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const { data, isLoading } = useOutreachAnalytics({
    company: company || undefined,
    role: role || undefined,
    status: status || undefined,
    from: from ? new Date(from).toISOString() : undefined,
    to: to ? new Date(to).toISOString() : undefined,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Analytics</h1>
        <p className="text-sm text-muted-foreground">Measure outreach volume, referral conversion, and company response performance</p>
      </div>

      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-5">
          <Input placeholder="Filter company..." value={company} onChange={(e) => setCompany(e.target.value)} />
          <Input placeholder="Filter job role..." value={role} onChange={(e) => setRole(e.target.value)} />
          <Select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All Statuses</option>
            {APPLICATION_STATUSES.map((s) => (
              <option key={s} value={s}>{formatStatusLabel(s)}</option>
            ))}
          </Select>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} title="From date" />
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} title="To date" />
        </div>
      </Card>

      {isLoading ? (
        <div className="py-12 text-center text-sm text-muted-foreground">Computing analytics...</div>
      ) : !data ? (
        <EmptyState title="No analytics data" description="Start tracking jobs and outreach to view performance metrics." />
      ) : (
        <>
          <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
            <StatCard label="Outreach Volume" value={data.totalOutreachSent} />
            <StatCard label="Response Rate" value={`${data.responseRatePercent}%`} accentClass="text-primary" />
            <StatCard label="Referral Conversion" value={`${data.referralConversionRatePercent}%`} />
            <StatCard label="Application Rate" value={`${data.applicationConversionRatePercent}%`} />
            <StatCard label="Interview Rate" value={`${data.interviewConversionRatePercent}%`} />
            <StatCard label="Offer Rate" value={`${data.offerConversionRatePercent}%`} accentClass="text-emerald-600" />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Monthly Outreach Performance</CardTitle></CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.monthlyPerformance}>
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.25} />
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="emailsSent" name="Emails Sent" fill="#2563eb" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="repliesReceived" name="Replies" fill="#10b981" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="applicationsCreated" name="Applications" fill="#6366f1" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Contact Relationship Performance</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {data.contactResponseStats.length === 0 ? (
                  <p className="py-8 text-center text-xs text-muted-foreground">No contacted relationship records in filter.</p>
                ) : (
                  data.contactResponseStats.map((r) => (
                    <div key={r.relationshipType} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium">{formatStatusLabel(r.label)}</span>
                        <span className="text-muted-foreground">{r.replied}/{r.contacted} replied ({r.responseRatePercent}%)</span>
                      </div>
                      <div className="h-2 rounded-full bg-muted overflow-hidden">
                        <div className="h-full bg-primary rounded-full" style={{ width: `${Math.min(100, r.responseRatePercent)}%` }} />
                      </div>
                    </div>
                  ))
                )}

                <div className="pt-4 border-t">
                  <p className="mb-2 text-xs font-semibold text-muted-foreground">Job Source Breakdown</p>
                  <div className="flex flex-wrap gap-3">
                    {data.jobSourceAnalysis.map((s) => (
                      <div key={s.sourceMethod} className="rounded-lg border px-3 py-2 text-xs">
                        <span className="font-semibold">{s.count}</span> via {s.label}
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card className="overflow-hidden">
            <CardHeader><CardTitle>Company-Wise Activity</CardTitle></CardHeader>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-muted/40 text-xs font-medium text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5">Company</th>
                    <th className="px-4 py-2.5">Jobs</th>
                    <th className="px-4 py-2.5">Applications</th>
                    <th className="px-4 py-2.5">Emails Sent</th>
                    <th className="px-4 py-2.5">Replies</th>
                    <th className="px-4 py-2.5">Interviews</th>
                  </tr>
                </thead>
                <tbody className="divide-y text-xs">
                  {data.companyWiseActivity.map((c) => (
                    <tr key={c.companyName}>
                      <td className="px-4 py-2.5 font-semibold">{c.companyName}</td>
                      <td className="px-4 py-2.5">{c.jobsCount}</td>
                      <td className="px-4 py-2.5">{c.applicationsCount}</td>
                      <td className="px-4 py-2.5">{c.emailsSent}</td>
                      <td className="px-4 py-2.5">{c.repliesReceived}</td>
                      <td className="px-4 py-2.5">{c.interviews}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
