import { createFileRoute } from '@tanstack/react-router';
import { ClinicPage, pageHead } from '@/components/clinic/clinic-page';
export const Route = createFileRoute('/consultas')({ head: () => pageHead('consultas'), component: () => <ClinicPage view="consultas" /> });
