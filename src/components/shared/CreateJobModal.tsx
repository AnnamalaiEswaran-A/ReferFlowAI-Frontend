import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Globe, Hash, PenLine, Sparkles } from 'lucide-react';
import { Button, Dialog, Input, Select, Textarea } from '@/components/ui/Primitives';
import { useCreateJob, useImportJob } from '@/api/hooks';
import { useToast } from '@/contexts/AppContexts';
import type { EmploymentType, Job, JobSourceMethod, WorkMode } from '@/types/api';

const jobSchema = z.object({
  companyName: z.string().min(1, 'Company name is required'),
  title: z.string().min(1, 'Job title is required'),
  externalJobId: z.string().optional(),
  jobPlatform: z.string().optional(),
  jobUrl: z.string().url('Must be a valid URL').optional().or(z.literal('')),
  careersUrl: z.string().url('Must be a valid URL').optional().or(z.literal('')),
  description: z.string().min(10, 'Description should be at least 10 characters'),
  requiredSkillsRaw: z.string().optional(),
  experienceRequirement: z.string().optional(),
  location: z.string().optional(),
  workMode: z.enum(['Unknown', 'Remote', 'Hybrid', 'Onsite']),
  employmentType: z.enum(['FullTime', 'PartTime', 'Contract', 'Internship', 'Freelance']),
  salaryRange: z.string().optional(),
  applicationDeadline: z.string().optional(),
  personalNotes: z.string().optional(),
});

type JobFormValues = z.infer<typeof jobSchema>;

export function CreateJobModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated?: (job: Job) => void;
}) {
  const [tab, setTab] = useState<'url' | 'id' | 'manual'>('url');
  const [urlInput, setUrlInput] = useState('');
  const [idInput, setIdInput] = useState('');
  const [platformInput, setPlatformInput] = useState('Greenhouse');
  const [careersUrlInput, setCareersUrlInput] = useState('');
  const [sourceMethod, setSourceMethod] = useState<JobSourceMethod>('Manual');
  const [extractMessage, setExtractMessage] = useState<string | null>(null);

  const importJob = useImportJob();
  const createJob = useCreateJob();
  const { toast } = useToast();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<JobFormValues>({
    resolver: zodResolver(jobSchema),
    defaultValues: {
      workMode: 'Unknown',
      employmentType: 'FullTime',
    },
  });

  useEffect(() => {
    if (!open) {
      setExtractMessage(null);
      reset({ workMode: 'Unknown', employmentType: 'FullTime' });
    }
  }, [open, reset]);

  const handleImport = async (method: 'JobUrl' | 'JobId') => {
    setExtractMessage(null);
    try {
      const res = await importJob.mutateAsync({
        method,
        jobUrl: method === 'JobUrl' ? urlInput : undefined,
        externalJobId: method === 'JobId' ? idInput : undefined,
        jobPlatform: method === 'JobId' ? platformInput : undefined,
        careersUrl: method === 'JobId' ? careersUrlInput || undefined : undefined,
        autoSaveIfExtracted: false,
      });

      setSourceMethod(method);
      if (res.extractedDraft) {
        const d = res.extractedDraft;
        reset({
          companyName: d.companyName || '',
          title: d.title || '',
          externalJobId: d.externalJobId || '',
          jobPlatform: d.jobPlatform || '',
          jobUrl: d.jobUrl || '',
          careersUrl: d.careersUrl || '',
          description: d.description || '',
          requiredSkillsRaw: (d.requiredSkills || []).join(', '),
          experienceRequirement: d.experienceRequirement || '',
          location: d.location || '',
          workMode: (d.workMode as WorkMode) || 'Unknown',
          employmentType: (d.employmentType as EmploymentType) || 'FullTime',
        });
      }
      setExtractMessage(res.message || 'Review the extracted fields below and save.');
      setTab('manual');
    } catch (err: any) {
      toast({ title: 'Extraction failed', description: err.message, variant: 'destructive' });
    }
  };

  const onSubmit = async (values: JobFormValues) => {
    try {
      const skills = (values.requiredSkillsRaw || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const created = await createJob.mutateAsync({
        companyName: values.companyName,
        title: values.title,
        externalJobId: values.externalJobId || undefined,
        jobPlatform: values.jobPlatform || undefined,
        jobUrl: values.jobUrl || undefined,
        careersUrl: values.careersUrl || undefined,
        description: values.description,
        requiredSkills: skills,
        experienceRequirement: values.experienceRequirement || undefined,
        location: values.location || undefined,
        workMode: values.workMode,
        employmentType: values.employmentType,
        salaryRange: values.salaryRange || undefined,
        applicationDeadline: values.applicationDeadline || null,
        personalNotes: values.personalNotes || undefined,
        sourceMethod,
        createApplicationAutomatically: true,
      });

      toast({ title: 'Job opportunity created', description: `${created.title} at ${created.companyName}`, variant: 'success' });
      onCreated?.(created);
      onClose();
    } catch (err: any) {
      toast({ title: 'Could not save job', description: err.message, variant: 'destructive' });
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Add Job Opportunity"
      description="Create via Job URL, Job ID lookup, or complete manual entry."
      maxWidth="max-w-3xl"
    >
      <div className="mb-5 flex gap-2 border-b pb-3">
        <Button type="button" variant={tab === 'url' ? 'default' : 'outline'} size="sm" onClick={() => setTab('url')}>
          <Globe className="h-3.5 w-3.5" /> Job URL
        </Button>
        <Button type="button" variant={tab === 'id' ? 'default' : 'outline'} size="sm" onClick={() => setTab('id')}>
          <Hash className="h-3.5 w-3.5" /> Job ID
        </Button>
        <Button type="button" variant={tab === 'manual' ? 'default' : 'outline'} size="sm" onClick={() => setTab('manual')}>
          <PenLine className="h-3.5 w-3.5" /> Manual / Review Form
        </Button>
      </div>

      {tab === 'url' && (
        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium">Paste Job URL</label>
            <Input
              placeholder="https://company.com/careers/jobs/12345"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
            />
            <p className="mt-1.5 text-xs text-muted-foreground">
              ReferFlow attempts to extract structured JobPosting metadata and falls back to a pre-filled correction form if blocked.
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setTab('manual')}>
              Enter Manually
            </Button>
            <Button
              type="button"
              disabled={!urlInput.trim() || importJob.isPending}
              onClick={() => handleImport('JobUrl')}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {importJob.isPending ? 'Extracting...' : 'Extract Job Details'}
            </Button>
          </div>
        </div>
      )}

      {tab === 'id' && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium">Job ID *</label>
              <Input placeholder="e.g. REQ-48219" value={idInput} onChange={(e) => setIdInput(e.target.value)} />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium">Job Platform</label>
              <Select value={platformInput} onChange={(e) => setPlatformInput(e.target.value)}>
                <option value="Greenhouse">Greenhouse</option>
                <option value="Lever">Lever</option>
                <option value="Workday">Workday</option>
                <option value="Ashby">Ashby</option>
                <option value="LinkedIn">LinkedIn</option>
                <option value="Company Careers">Company Careers</option>
              </Select>
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium">Company Careers URL (optional)</label>
            <Input
              placeholder="https://careers.company.com/jobs"
              value={careersUrlInput}
              onChange={(e) => setCareersUrlInput(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setTab('manual')}>
              Fill Manually
            </Button>
            <Button
              type="button"
              disabled={!idInput.trim() || importJob.isPending}
              onClick={() => handleImport('JobId')}
            >
              {importJob.isPending ? 'Looking up...' : 'Lookup & Continue'}
            </Button>
          </div>
        </div>
      )}

      {tab === 'manual' && (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {extractMessage && (
            <div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-800 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-200">
              {extractMessage}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Company Name *</label>
              <Input {...register('companyName')} placeholder="e.g. Stripe" />
              {errors.companyName && <p className="mt-1 text-xs text-rose-600">{errors.companyName.message}</p>}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Job Title *</label>
              <Input {...register('title')} placeholder="e.g. Senior Backend Engineer" />
              {errors.title && <p className="mt-1 text-xs text-rose-600">{errors.title.message}</p>}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Job ID</label>
              <Input {...register('externalJobId')} placeholder="REQ-12345" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Platform</label>
              <Input {...register('jobPlatform')} placeholder="Greenhouse" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Experience</label>
              <Input {...register('experienceRequirement')} placeholder="5+ years" />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Job URL</label>
              <Input {...register('jobUrl')} placeholder="https://..." />
              {errors.jobUrl && <p className="mt-1 text-xs text-rose-600">{errors.jobUrl.message}</p>}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Location</label>
              <Input {...register('location')} placeholder="San Francisco / Remote" />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-medium">Work Mode</label>
              <Select {...register('workMode')}>
                <option value="Unknown">Unknown</option>
                <option value="Remote">Remote</option>
                <option value="Hybrid">Hybrid</option>
                <option value="Onsite">Onsite</option>
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Employment Type</label>
              <Select {...register('employmentType')}>
                <option value="FullTime">Full-Time</option>
                <option value="PartTime">Part-Time</option>
                <option value="Contract">Contract</option>
                <option value="Internship">Internship</option>
                <option value="Freelance">Freelance</option>
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Salary Range</label>
              <Input {...register('salaryRange')} placeholder="$180k - $220k" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Deadline</label>
              <Input type="date" {...register('applicationDeadline')} />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">Required Skills (comma-separated)</label>
            <Input {...register('requiredSkillsRaw')} placeholder="C#, .NET, React, PostgreSQL, Docker" />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">Job Description *</label>
            <Textarea {...register('description')} rows={5} placeholder="Paste the job responsibilities and requirements..." />
            {errors.description && <p className="mt-1 text-xs text-rose-600">{errors.description.message}</p>}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">Personal Notes</label>
            <Textarea {...register('personalNotes')} rows={2} placeholder="Target team, referral angle, or priority..." />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={createJob.isPending}>
              {createJob.isPending ? 'Saving...' : 'Create Job & Application'}
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
