import { Badge } from '@/components/ui/Primitives';
import {
  APPLICATION_STATUS_COLORS,
  CONTACT_STATUS_COLORS,
  formatStatusLabel,
} from '@/lib/utils';
import type { ApplicationStatus, ContactOutreachStatus } from '@/types/api';

export function ApplicationStatusBadge({ status }: { status: ApplicationStatus }) {
  return <Badge className={APPLICATION_STATUS_COLORS[status]}>{formatStatusLabel(status)}</Badge>;
}

export function ContactOutreachBadge({ status }: { status: ContactOutreachStatus }) {
  return <Badge className={CONTACT_STATUS_COLORS[status]}>{formatStatusLabel(status)}</Badge>;
}
