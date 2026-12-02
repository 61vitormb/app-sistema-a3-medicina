import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { api } from './routes/index.js';
import { pool } from './db.js';
export const app = express();
const root = path.dirname(fileURLToPath(import.meta.url));
app.disable('x-powered-by');
app.use(express.json({ limit: '100kb' }));
// Somente loopback: este sistema acadêmico não tem autenticação e não deve ser exposto à internet.
app.use('/api', (req, res, next) => {
  const origin = req.headers.origin;
  if (origin && origin !== `http://${req.headers.host}`) return res.status(403).json({ message: 'Origem não autorizada.' });
  res.set('Cache-Control', 'no-store'); next();
});
app.use('/api', api);
app.use('/api', (_req, res) => res.status(404).json({ message: 'Rota não encontrada.' }));
app.use(express.static(path.join(root, 'public')));
app.use((error, _req, res, _next) => res.status(error.type === 'entity.parse.failed' ? 400 : 500).json({ message: error.type === 'entity.parse.failed' ? 'JSON inválido.' : 'Não foi possível processar a solicitação.' }));
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 3000);
  const server = app.listen(port, '127.0.0.1', () => console.log(`Clínica disponível em http://localhost:${port}`));
  async function stop() { server.close(); await pool.end(); process.exit(0); }
  process.on('SIGINT', stop); process.on('SIGTERM', stop);
}
