import { createFileRoute } from '@tanstack/react-router';
import { ClinicPage, pageHead } from '@/components/clinic/clinic-page';
export const Route = createFileRoute('/medicos')({ head: () => pageHead('medicos'), component: () => <ClinicPage view="medicos" /> });
