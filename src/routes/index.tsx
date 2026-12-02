import { createFileRoute } from '@tanstack/react-router';
import { ClinicPage, pageHead } from '@/components/clinic/clinic-page';
export const Route = createFileRoute('/')({ head: () => pageHead('dashboard'), component: () => <ClinicPage view="dashboard" /> });
