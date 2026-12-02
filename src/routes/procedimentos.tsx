import { createFileRoute } from '@tanstack/react-router';
import { ClinicPage, pageHead } from '@/components/clinic/clinic-page';
export const Route = createFileRoute('/procedimentos')({ head: () => pageHead('procedimentos'), component: () => <ClinicPage view="procedimentos" /> });
