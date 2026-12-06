import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, FileUp, Mail, Send, Sparkles } from 'lucide-react';
import { useAuth } from '@/contexts/AppContexts';
import { useToast } from '@/contexts/AppContexts';
import { api } from '@/api/client';
import { useProfile, useResumes, useUpdateProfile } from '@/api/hooks';
import { Button, Card, CardContent, CardHeader, CardTitle, Input } from '@/components/ui/Primitives';
import type { ParsedProfileSuggestion, Resume } from '@/types/api';

export function LoginPage() {
  const { login } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await login(email, password);
      toast({ title: 'Welcome back', description: res.user.fullName, variant: 'success' });
      navigate(res.user.onboardingCompleted ? '/dashboard' : '/onboarding');
    } catch (err: any) {
      toast({ title: 'Sign in failed', description: err.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40 p-4">
      <Card className="w-full max-w-md shadow-lg">
        <CardHeader className="space-y-2 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow">
            <Send className="h-5 w-5" />
          </div>
          <CardTitle className="text-xl">Sign in to ReferFlow</CardTitle>
          <p className="text-xs text-muted-foreground">AI-powered job referral and email outreach command center</p>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium">Email</label>
              <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-medium">Password</label>
                <Link to="/forgot-password" className="text-xs text-primary hover:underline">Forgot password?</Link>
              </div>
              <Input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Signing in...' : 'Sign In'}
            </Button>
          </form>

          <p className="mt-5 text-center text-xs text-muted-foreground">
            New to ReferFlow?{' '}
            <Link to="/register" className="font-semibold text-primary hover:underline">Create an account</Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await register(email, password, fullName);
      toast({ title: 'Account created', description: 'Let us set up your professional profile.', variant: 'success' });
      navigate('/onboarding');
    } catch (err: any) {
      toast({ title: 'Registration failed', description: err.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40 p-4">
      <Card className="w-full max-w-md shadow-lg">
        <CardHeader className="space-y-2 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow">
            <Send className="h-5 w-5" />
          </div>
          <CardTitle className="text-xl">Create your ReferFlow account</CardTitle>
          <p className="text-xs text-muted-foreground">Organize referrals, AI outreach, and Gmail threads in one place</p>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium">Full Name</label>
              <Input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Alex Rivera" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Email</label>
              <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="alex@example.com" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Password (8+ chars, upper, lower, digit)</label>
              <Input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Creating account...' : 'Create Account'}
            </Button>
          </form>
          <p className="mt-5 text-center text-xs text-muted-foreground">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-primary hover:underline">Sign in</Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

export function ForgotPasswordPage() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [step, setStep] = useState<'request' | 'reset'>('request');

  const requestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post<{ message: string; devResetToken?: string }>('/api/auth/forgot-password', { email });
      if (res.devResetToken) setToken(res.devResetToken);
      toast({ title: 'Reset initiated', description: res.message });
      setStep('reset');
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    }
  };

  const resetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/api/auth/reset-password', { email, token, newPassword });
      toast({ title: 'Password updated', variant: 'success' });
      navigate('/login');
    } catch (err: any) {
      toast({ title: 'Reset failed', description: err.message, variant: 'destructive' });
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40 p-4">
      <Card className="w-full max-w-md shadow-lg">
        <CardHeader>
          <CardTitle>Reset Password</CardTitle>
        </CardHeader>
        <CardContent>
          {step === 'request' ? (
            <form onSubmit={requestReset} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium">Account Email</label>
                <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <Button type="submit" className="w-full">Send Reset Token</Button>
            </form>
          ) : (
            <form onSubmit={resetPassword} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium">Reset Token</label>
                <Input required value={token} onChange={(e) => setToken(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">New Password</label>
                <Input type="password" required minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
              </div>
              <Button type="submit" className="w-full">Update Password</Button>
            </form>
          )}
          <div className="mt-4 text-center text-xs">
            <Link to="/login" className="text-primary hover:underline">Back to Sign in</Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export function OnboardingPage() {
  const { user, refreshUser } = useAuth();
  const { data: profile } = useProfile();
  const { data: resumes = [], refetch: refetchResumes } = useResumes();
  const updateProfile = useUpdateProfile();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [fullName, setFullName] = useState(profile?.fullName || user?.fullName || '');
  const [headline, setHeadline] = useState(profile?.headline || '');
  const [designation, setDesignation] = useState(profile?.currentDesignation || '');
  const [experience, setExperience] = useState(String(profile?.totalExperienceYears ?? 3));
  const [company, setCompany] = useState(profile?.currentCompany || '');
  const [skills, setSkills] = useState(profile?.technicalSkills.join(', ') || '');
  const [roles, setRoles] = useState(profile?.preferredRoles.join(', ') || '');
  const [locations, setLocations] = useState(profile?.preferredLocations.join(', ') || '');
  const [contactEmail, setContactEmail] = useState(profile?.contactEmail || user?.email || '');
  const [uploading, setUploading] = useState(false);

  const saveProfileStep = async (completed: boolean) => {
    try {
      await updateProfile.mutateAsync({
        fullName: fullName || user?.fullName || '',
        headline: headline || 'Software Engineer',
        currentDesignation: designation || 'Engineer',
        totalExperienceYears: Number(experience) || 0,
        currentCompany: company || '',
        technicalSkills: skills.split(',').map((s) => s.trim()).filter(Boolean),
        preferredRoles: roles.split(',').map((s) => s.trim()).filter(Boolean),
        preferredLocations: locations.split(',').map((s) => s.trim()).filter(Boolean),
        contactEmail: contactEmail || user?.email || '',
        linkedInUrl: profile?.linkedInUrl || null,
        portfolioUrl: profile?.portfolioUrl || null,
        defaultFollowUpIntervalDays: 4,
        timeZoneId: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
        onboardingCompleted: completed,
      });
      if (completed) {
        await refreshUser();
        toast({ title: 'Onboarding complete!', variant: 'success' });
        navigate('/dashboard');
      } else {
        setStep(2);
      }
    } catch (err: any) {
      toast({ title: 'Failed to save profile', description: err.message, variant: 'destructive' });
    }
  };

  const applySuggestion = (s?: ParsedProfileSuggestion | null): number => {
    if (!s) return 0;
    let count = 0;
    if (s.fullName) { setFullName(s.fullName); count++; }
    if (s.contactEmail) { setContactEmail(s.contactEmail); count++; }
    if (s.headline) { setHeadline(s.headline); count++; }
    if (s.currentDesignation) { setDesignation(s.currentDesignation); count++; }
    if (s.currentCompany) { setCompany(s.currentCompany); count++; }
    if (s.totalExperienceYears != null && s.totalExperienceYears > 0) { setExperience(String(s.totalExperienceYears)); count++; }
    if (s.technicalSkills?.length > 0) { setSkills(s.technicalSkills.join(', ')); count++; }
    if (s.preferredRoles?.length > 0) { setRoles(s.preferredRoles.join(', ')); count++; }
    if (s.preferredLocations?.length > 0) { setLocations(s.preferredLocations.join(', ')); count++; }
    return count;
  };

  const handleResumeUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('title', file.name.replace(/\.[^/.]+$/, ''));
      fd.append('setAsDefault', 'true');
      const uploaded = await api.post<Resume>('/api/resumes', fd);
      await refetchResumes();
      const filled = applySuggestion(uploaded.suggestedProfile);
      toast({
        title: filled > 0 ? `Resume parsed & ${filled} profile field(s) auto-filled` : 'Resume uploaded & parsed',
        variant: 'success',
      });
    } catch (err: any) {
      toast({ title: 'Upload failed', description: err.message, variant: 'destructive' });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6 py-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Welcome to ReferFlow</h1>
        <p className="text-sm text-muted-foreground">Set up your factual profile so AI emails stay accurate and personalized.</p>
      </div>

      <div className="flex gap-2">
        {[1, 2, 3].map((n) => (
          <div key={n} className={`flex-1 rounded-full h-2 ${step >= n ? 'bg-primary' : 'bg-muted'}`} />
        ))}
      </div>

      {step === 1 && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle>1. Professional Profile</CardTitle>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border bg-primary/5 px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/10">
              <Sparkles className="h-3.5 w-3.5" />
              {uploading ? 'Parsing Resume...' : 'Auto-Fill from Resume (PDF / DOCX)'}
              <input type="file" accept=".pdf,.docx,.doc,.txt,.md" className="hidden" onChange={handleResumeUpload} />
            </label>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Full Name *</label>
                <Input value={fullName} onChange={(e) => setFullName(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Contact Email *</label>
                <Input type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Professional Headline *</label>
              <Input value={headline} onChange={(e) => setHeadline(e.target.value)} placeholder="Senior Full-Stack Engineer | .NET & React" />
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Current Designation *</label>
                <Input value={designation} onChange={(e) => setDesignation(e.target.value)} placeholder="Senior Software Engineer" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Current Company</label>
                <Input value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Acme Corp" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Total Experience (Years)</label>
                <Input type="number" step="0.5" value={experience} onChange={(e) => setExperience(e.target.value)} />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Technical Skills (comma-separated)</label>
              <Input value={skills} onChange={(e) => setSkills(e.target.value)} placeholder="C#, .NET, React, TypeScript, PostgreSQL" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Preferred Job Roles</label>
                <Input value={roles} onChange={(e) => setRoles(e.target.value)} placeholder="Senior Backend Engineer, Staff Engineer" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Preferred Locations</label>
                <Input value={locations} onChange={(e) => setLocations(e.target.value)} placeholder="Remote, San Francisco, Seattle" />
              </div>
            </div>
            <div className="flex justify-end">
              <Button onClick={() => saveProfileStep(false)} disabled={updateProfile.isPending}>
                Continue to Resume →
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === 2 && (
        <Card>
          <CardHeader><CardTitle>2. Upload Resume</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center hover:bg-accent/40">
              <FileUp className="h-8 w-8 text-primary mb-2" />
              <span className="text-sm font-medium">{uploading ? 'Uploading & parsing...' : 'Upload PDF, DOCX, or TXT Resume'}</span>
              <span className="text-xs text-muted-foreground mt-1">Text and skills are extracted for AI personalization</span>
              <input type="file" accept=".pdf,.docx,.doc,.txt,.md" className="hidden" onChange={handleResumeUpload} />
            </label>
            {resumes.length > 0 && (
              <div className="space-y-2">
                {resumes.map((r) => (
                  <div key={r.id} className="flex items-center justify-between rounded-lg border px-3 py-2 text-xs">
                    <span className="font-medium flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" /> {r.title}
                    </span>
                    <span className="text-muted-foreground">{r.versions.length} version(s)</span>
                  </div>
                ))}
              </div>
            )}
            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setStep(1)}>← Back</Button>
              <Button onClick={() => setStep(3)}>Continue to Email Setup →</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === 3 && (
        <Card>
          <CardHeader><CardTitle>3. Connect Gmail &amp; Launch</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              You can connect your Gmail account now in Settings or finish onboarding and explore the dashboard first.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button variant="outline" onClick={() => navigate('/settings')}>
                <Mail className="h-4 w-4" /> Go to Gmail Connection
              </Button>
              <Button onClick={() => saveProfileStep(true)}>
                <Sparkles className="h-4 w-4" /> Finish Onboarding &amp; Open Dashboard
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
