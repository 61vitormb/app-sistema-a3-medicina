import { createContext, useContext, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { deletionError, keys, nextSequence, normalize, seedData, validate, type ClinicData, type Entity, type Row } from '@/lib/clinic-data';
type ClinicContextType = { data: ClinicData; save: (entity: Entity, row: Row, original?: Row) => boolean; remove: (entity: Entity, row: Row) => boolean };
const ClinicContext = createContext<ClinicContextType | null>(null);
export function ClinicProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState(seedData);
  function save(entity: Entity, input: Row, original?: Row) {
    const row = normalize(input);
    const error = validate(data, entity, row, original);
    if (error) { toast.error(error); return false; }
    if (!original) {
      if (entity === 'prescricoes') row['numero_sequencial'] = nextSequence(data.prescricoes, Number(row['CONSULTA_codigo_consulta']));
      else if (entity !== 'vinculos') row[keys[entity]] = Math.max(0, ...data[entity].map(r => Number(r[keys[entity]]))) + 1;
    }
    setData(d => ({ ...d, [entity]: original ? d[entity].map(r => r === original ? row : r) : [...d[entity], row] }));
    toast.success(original ? 'Registro atualizado na demonstração.' : 'Registro cadastrado na demonstração.');
    return true;
  }
  function remove(entity: Entity, row: Row) {
    const error = deletionError(data, entity, row);
    if (error) { toast.error(error); return false; }
    setData(d => ({ ...d, [entity]: d[entity].filter(r => r !== row), ...(entity === 'consultas' ? { vinculos: d.vinculos.filter(r => r['CONSULTA_codigo_consulta'] !== row['codigo_consulta']), prescricoes: d.prescricoes.filter(r => r['CONSULTA_codigo_consulta'] !== row['codigo_consulta']) } : {}) }));
    toast.success('Registro excluído na demonstração.'); return true;
  }
  return <ClinicContext.Provider value={{ data, save, remove }}>{children}</ClinicContext.Provider>;
}
export function useClinic() { const c = useContext(ClinicContext); if (!c) throw new Error('ClinicProvider ausente'); return c; }
