import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ExternalLink, Mail, Plus, Search, Trash2, Users } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useContacts, useCreateContact } from '@/api/hooks';
import { api } from '@/api/client';
import { EmailComposerModal } from '@/components/shared/EmailComposerModal';
import { ReferralAgentModal } from '@/components/shared/ReferralAgentModal';
import { Badge, Button, Card, Dialog, EmptyState, Input, Select, Textarea } from '@/components/ui/Primitives';
import { useToast } from '@/contexts/AppContexts';
import { formatStatusLabel } from '@/lib/utils';
import type { Contact, ContactRelationshipType } from '@/types/api';

const contactSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  email: z.string().email('Valid email is required'),
  companyName: z.string().min(1, 'Company is required'),
  designation: z.string().optional(),
  linkedInUrl: z.string().optional(),
  contactSource: z.string().optional(),
  relationshipType: z.enum(['Employee', 'Recruiter', 'HiringManager', 'HR', 'ReferralContact', 'Other']),
  notes: z.string().optional(),
});

type ContactFormValues = z.infer<typeof contactSchema>;

export function ContactsPage() {
  const [search, setSearch] = useState('');
  const [relationshipType, setRelationshipType] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [agentOpen, setAgentOpen] = useState(false);
  const [composeContactId, setComposeContactId] = useState<string | undefined>(undefined);
  const [composeContacts, setComposeContacts] = useState<Contact[]>([]);
  const [composeOpen, setComposeOpen] = useState(false);

  const qc = useQueryClient();
  const { toast } = useToast();
  const { data, isLoading } = useContacts({ search, relationshipType });
  const createContact = useCreateContact();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ContactFormValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: { relationshipType: 'Employee' },
  });

  const onSubmit = async (values: ContactFormValues) => {
    try {
      await createContact.mutateAsync({
        ...values,
        relationshipType: values.relationshipType as ContactRelationshipType,
      });
      toast({ title: 'Contact added', variant: 'success' });
      reset({ relationshipType: 'Employee' });
      setCreateOpen(false);
    } catch (err: any) {
      toast({ title: 'Failed to add contact', description: err.message, variant: 'destructive' });
    }
  };

  const handleDelete = async (id: string) => {
    await api.del(`/api/contacts/${id}`);
    qc.invalidateQueries({ queryKey: ['contacts'] });
    toast({ title: 'Contact deleted' });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Contacts</h1>
          <p className="text-sm text-muted-foreground">Manage employees, recruiters, hiring managers, and referral contacts</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setAgentOpen(true)}>
            <Users className="h-4 w-4" /> Referral Agent (Find Contacts)
          </Button>
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" /> Add Contact
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search name, email, company, or role..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select className="w-48" value={relationshipType} onChange={(e) => setRelationshipType(e.target.value)}>
          <option value="">All Relationships</option>
          <option value="Employee">Employee</option>
          <option value="Recruiter">Recruiter</option>
          <option value="HiringManager">Hiring Manager</option>
          <option value="HR">HR</option>
          <option value="ReferralContact">Referral Contact</option>
          <option value="Other">Other</option>
        </Select>
      </div>

      {isLoading ? (
        <div className="py-12 text-center text-sm text-muted-foreground">Loading contacts...</div>
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title="No contacts yet"
          description="Add employees, alumni, or recruiters so you can personalize and send referral requests."
          action={<Button onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4" /> Add Contact</Button>}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.items.map((c) => (
            <Card key={c.id} className="p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold">{c.name}</h3>
                    <p className="text-xs font-medium text-primary">{c.companyName}{c.designation ? ` · ${c.designation}` : ''}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(c.id)}
                    className="rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <p className="mt-2 text-xs text-muted-foreground">{c.email}</p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  <Badge className="bg-muted">{formatStatusLabel(c.relationshipType)}</Badge>
                  {c.contactSource && <Badge>{c.contactSource}</Badge>}
                  <Badge>{c.linkedApplicationCount} app(s)</Badge>
                </div>

                {c.notes && <p className="mt-2.5 line-clamp-2 text-xs text-muted-foreground">{c.notes}</p>}
              </div>

              <div className="mt-4 flex items-center justify-between border-t pt-3">
                {c.linkedInUrl ? (
                  <a href={c.linkedInUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
                    LinkedIn <ExternalLink className="h-3 w-3" />
                  </a>
                ) : <span />}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setComposeContacts([]);
                    setComposeContactId(c.id);
                    setComposeOpen(true);
                  }}
                >
                  <Mail className="h-3.5 w-3.5" /> Start Outreach
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} title="Add Referral Contact">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Name *</label>
              <Input {...register('name')} placeholder="Maya Chen" />
              {errors.name && <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p>}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Email *</label>
              <Input type="email" {...register('email')} placeholder="maya@company.com" />
              {errors.email && <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Company *</label>
              <Input {...register('companyName')} placeholder="Stripe" />
              {errors.companyName && <p className="mt-1 text-xs text-rose-600">{errors.companyName.message}</p>}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Designation</label>
              <Input {...register('designation')} placeholder="Staff Software Engineer" />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Relationship Type</label>
              <Select {...register('relationshipType')}>
                <option value="Employee">Employee</option>
                <option value="Recruiter">Recruiter</option>
                <option value="HiringManager">Hiring Manager</option>
                <option value="HR">HR</option>
                <option value="ReferralContact">Referral Contact</option>
                <option value="Other">Other</option>
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Contact Source</label>
              <Input {...register('contactSource')} placeholder="LinkedIn / Alumni" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">LinkedIn URL</label>
              <Input {...register('linkedInUrl')} placeholder="https://linkedin.com/in/..." />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">Notes</label>
            <Textarea {...register('notes')} rows={2} placeholder="Context on how you know this contact..." />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={createContact.isPending}>Save Contact</Button>
          </div>
        </form>
      </Dialog>

      <ReferralAgentModal
        open={agentOpen}
        onClose={() => setAgentOpen(false)}
        onProceedToComposer={(selected) => {
          setAgentOpen(false);
          setComposeContactId(undefined);
          setComposeContacts(selected);
          setComposeOpen(true);
        }}
      />

      <EmailComposerModal
        open={composeOpen}
        onClose={() => {
          setComposeOpen(false);
          setComposeContactId(undefined);
          setComposeContacts([]);
        }}
        defaultContactId={composeContactId}
        selectedContacts={composeContacts}
      />
    </div>
  );
}
