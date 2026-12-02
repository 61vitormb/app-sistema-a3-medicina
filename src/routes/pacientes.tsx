import { createFileRoute } from '@tanstack/react-router';
import { ClinicPage, pageHead } from '@/components/clinic/clinic-page';
export const Route = createFileRoute('/pacientes')({ head: () => pageHead('pacientes'), component: () => <ClinicPage view="pacientes" /> });
