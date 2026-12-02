'use strict';
/* =========================================================
   clínica a3 — Frontend (HTML + CSS + JavaScript puro)
   Todas as operações chamam a API REST do Express, que executa
   SQL puro (mysql2/promise) no banco clinica_medica.
   ========================================================= */

// ---------- Utilidades ----------
const $ = (sel, root = document) => root.querySelector(sel);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ic = (name) => `<i data-lucide="${name}"></i>`;
const refreshIcons = () => { if (window.lucide) window.lucide.createIcons(); };
const fmtDate = (v) => (v ? String(v).slice(0, 10).split('-').reverse().join('/') : '—');
const fmtTime = (v) => (v ? String(v).slice(0, 5) : '—');
const money = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const pad = (n) => String(n ?? 0).padStart(2, '0');
const initials = (name) => String(name || '').replace(/^(Dra?\.)\s*/i, '').split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
const todayISO = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const digits = (v) => String(v || '').replace(/\D/g, '');

const TIPOS = ['PRESENCIAL', 'TELECONSULTA', 'DOMICILIAR'];
const TIPO_ICON = { PRESENCIAL: 'stethoscope', TELECONSULTA: 'video', DOMICILIAR: 'house' };
const CATEGORIAS = ['Exame Laboratorial', 'Exame de Imagem', 'Procedimento Clínico'];
const CAT_CLASS = { 'Exame Laboratorial': 'cat-lab', 'Exame de Imagem': 'cat-img', 'Procedimento Clínico': 'cat-cli' };

// Metadados de cada entidade (nome da tabela real no MySQL, chave, rótulos)
const ENT = {
  pacientes:     { table: 'PACIENTE', pk: 'codigo_paciente', one: 'paciente', title: 'Pacientes', icon: 'users' },
  medicos:       { table: 'MEDICO', pk: 'codigo_medico', one: 'médico', title: 'Médicos', icon: 'stethoscope' },
  procedimentos: { table: 'PROCEDIMENTO', pk: 'codigo_procedimento', one: 'procedimento', title: 'Procedimentos', icon: 'flask-conical' },
  consultas:     { table: 'CONSULTA', pk: 'codigo_consulta', one: 'consulta', title: 'Consultas', icon: 'calendar-heart' },
  vinculos:      { table: 'CONSULTA_PROCEDIMENTO', pk: 'PROCEDIMENTO_codigo_procedimento', one: 'procedimento da consulta' },
  prescricoes:   { table: 'ITEM_PRESCRICAO', pk: 'numero_sequencial', one: 'item de prescrição' },
};

const NAV = [
  { view: 'dashboard', label: 'Visão geral', icon: 'layout-dashboard' },
  { view: 'pacientes', label: 'Pacientes', icon: 'users' },
  { view: 'medicos', label: 'Médicos', icon: 'stethoscope' },
  { view: 'procedimentos', label: 'Procedimentos', icon: 'flask-conical' },
  { view: 'consultas', label: 'Consultas', icon: 'calendar-heart' },
];

const PAGES = {
  dashboard: { eyebrow: 'Dados em tempo real do banco clinica_medica', title: 'Visão <i>geral</i>', lead: '' },
  pacientes: { eyebrow: 'Tabela PACIENTE', title: 'Pacien<i>tes</i>', lead: 'Cadastre, pesquise, edite e exclua pacientes. O CPF é único no banco.' },
  medicos: { eyebrow: 'Tabela MEDICO', title: 'Corpo <i>clínico</i>', lead: 'Médicos da clínica. O CRM é único e não pode se repetir.' },
  procedimentos: { eyebrow: 'Tabela PROCEDIMENTO', title: 'Catálogo de <i>procedimentos</i>', lead: 'Exames laboratoriais, exames de imagem e procedimentos clínicos.' },
  consultas: { eyebrow: 'Tabela CONSULTA · INNER JOIN PACIENTE + MEDICO', title: 'Consultas & <i>atendimento</i>', lead: 'Agenda, prontuário, procedimentos vinculados e prescrições.' },
};

// ---------- Estado da aplicação ----------
const state = {
  view: 'dashboard',
  connected: null,
  loading: true,
  data: { pacientes: [], medicos: [], procedimentos: [], consultas: [] },
  totals: {},
  search: '',
  tipo: '',
  medico: '',
  categoria: '',
  form: null,       // { entity, row }
  deleting: null,   // { entity, row, consultaId }
  record: null,     // { id, consulta, vinculos, prescricoes, editProc, editRx }
};

// ---------- Comunicação com a API ----------
async function api(path, method = 'GET', body) {
  const options = { method, headers: { 'Content-Type': 'application/json' } };
  if (body) options.body = JSON.stringify(body);
  let res;
  try {
    res = await fetch('/api' + path, options);
  } catch {
    throw new Error('Servidor Node.js indisponível. Execute "npm start" na pasta do projeto.');
  }
  let json = {};
  try { json = await res.json(); } catch { /* resposta sem JSON */ }
  if (!res.ok) throw new Error(json.message || 'Não foi possível concluir a operação.');
  return json;
}

function toast(op, message, isError = false) {
  const el = document.createElement('div');
  el.className = 'toast' + (isError ? ' error' : '');
  el.innerHTML = `<span class="t-ico">${ic(isError ? 'circle-alert' : 'circle-check')}</span><div><strong>${esc(op)}</strong><p>${esc(message)}</p></div>`;
  $('#toasts').append(el);
  refreshIcons();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, isError ? 7000 : 4500);
}

async function checkStatus() {
  try {
    const s = await api('/status');
    state.connected = true;
    renderStatus(s.database);
  } catch (e) {
    state.connected = false;
    renderStatus(null, e.message);
  }
}

function renderStatus(database, error) {
  const card = $('#db-status');
  card.className = 'db-card ' + (state.connected ? 'on' : 'off');
  card.innerHTML = state.connected
    ? `<div class="db-card-head"><span class="db-dot"></span><strong>MySQL conectado</strong></div><p>${esc(database || 'clinica_medica')}</p><span class="db-meta">mysql2/promise · pool ativo</span>`
    : `<div class="db-card-head"><span class="db-dot"></span><strong>MySQL desconectado</strong></div><p>clinica_medica</p><span class="db-meta" title="${esc(error)}">Verifique o serviço e o .env</span>`;
}

async function loadAll({ silent = false } = {}) {
  if (!silent) { state.loading = true; render(); }
  try {
    const [pacientes, medicos, procedimentos, consultas, totals] = await Promise.all([
      api('/pacientes'), api('/medicos'), api('/procedimentos'), api('/consultas'), api('/dashboard'),
    ]);
    state.data = { pacientes, medicos, procedimentos, consultas };
    state.totals = totals;
    state.connected = true;
    renderStatus('clinica_medica');
  } catch (e) {
    state.connected = false;
    renderStatus(null, e.message);
    if (!silent) toast('ERRO DE CONEXÃO', e.message, true);
  }
  state.loading = false;
  render();
}

// ---------- Componentes de interface ----------
const badgeTipo = (t) => `<span class="badge ${esc(t)}">${ic(TIPO_ICON[t] || 'circle')}${esc(t)}</span>`;
const badgeCat = (c) => `<span class="badge ${CAT_CLASS[c] || ''}">${esc(c)}</span>`;
const statusConsulta = (c) => (c.diagnostico ? '<span class="status done">Realizada</span>' : '<span class="status wait">Agendada</span>');
const avatarColor = (id) => ['', 'lime', 'sky', 'dark'][Number(id) % 4];
const person = (name, sub, id = 0) => `<div class="person"><span class="avatar ${avatarColor(id)}">${esc(initials(name))}</span><div><strong>${esc(name)}</strong>${sub ? `<span class="sub">${esc(sub)}</span>` : ''}</div></div>`;

function rowActions(entity, row, { open = false } = {}) {
  const id = row[ENT[entity].pk];
  return `<div class="actions">
    ${open ? `<button class="icon-btn sm open" data-record="${id}" title="Abrir prontuário/detalhes" aria-label="Abrir prontuário da consulta ${id}">${ic('clipboard-list')}</button>` : ''}
    <button class="icon-btn sm edit" data-edit="${entity}" data-id="${id}" title="Editar (UPDATE)" aria-label="Editar ${ENT[entity].one} ${id}">${ic('pencil')}</button>
    <button class="icon-btn sm del" data-delete="${entity}" data-id="${id}" title="Excluir (DELETE)" aria-label="Excluir ${ENT[entity].one} ${id}">${ic('trash-2')}</button>
  </div>`;
}

function tableShell(headers, rowsHtml, count, emptyText, cls = '') {
  return `<div class="card table-card"><div class="table-scroll"><table class="grid ${cls}">
    <thead><tr>${headers.map((h) => `<th${h === 'Ações' ? ' style="text-align:right"' : ''}>${h}</th>`).join('')}</tr></thead>
    <tbody>${rowsHtml}</tbody></table>
    ${count ? '' : `<div class="empty">${ic('search-x')}<p>${esc(emptyText)}</p></div>`}
    </div><div class="table-foot"><span>${count} registro(s) retornado(s) pelo SELECT</span><span>clinica_medica</span></div></div>`;
}

function pageHead(view, extra = '') {
  const p = PAGES[view];
  return `<section class="page-head">
    <div>
      <span class="eyebrow">${ic('database')}${esc(p.eyebrow)}</span>
      <h1 class="page-title">${p.title}</h1>
      ${p.lead ? `<p class="lead">${esc(p.lead)}</p>` : ''}
    </div>
    <div class="head-actions">${extra}</div>
  </section>`;
}

const newButton = (entity, label) => `<button class="btn dark" data-new="${entity}"><span class="plus">${ic('plus')}</span>${label}</button>`;

// ---------- Renderização principal ----------
function render() {
  $('#nav').innerHTML = NAV.map((n) => {
    const count = n.view === 'dashboard' ? '' : `<span class="nav-count">${state.data[n.view]?.length ?? ''}</span>`;
    return `<a href="#${n.view}" class="nav-item ${state.view === n.view ? 'active' : ''}"><span class="nav-ico">${ic(n.icon)}</span>${n.label}${count}</a>`;
  }).join('');
  const current = NAV.find((n) => n.view === state.view);
  $('#crumb').textContent = current.label;
  document.title = `${current.label} · clínica a3`;

  const main = $('#main');
  if (state.loading) {
    main.innerHTML = `${pageHead(state.view)}<div class="stats">${'<div class="skeleton"></div>'.repeat(4)}</div><div class="skeleton" style="height:260px"></div>`;
  } else if (state.view === 'dashboard') {
    main.innerHTML = renderDashboard();
  } else {
    main.innerHTML = renderListPage(state.view);
  }
  refreshIcons();
}

// ---------- Dashboard ----------
function renderDashboard() {
  const t = state.totals;
  const { pacientes, medicos, consultas } = state.data;
  const hoje = todayISO();
  const proximas = consultas
    .filter((c) => c.data_consulta >= hoje)
    .sort((a, b) => (a.data_consulta + a.horario).localeCompare(b.data_consulta + b.horario));
  const proxima = proximas[0];
  const pacientesAtendidos = new Set(consultas.map((c) => c.PACIENTE_codigo_paciente)).size;
  const medicosAtivos = new Set(consultas.map((c) => c.MEDICO_codigo_medico)).size;
  const especialidades = new Set(medicos.map((m) => m.especialidade_principal)).size;
  const pct = (a, b) => (b ? Math.min(86, Math.max(6, Math.round((a / b) * 86))) : 6);

  const insight = proxima
    ? `Próxima consulta: <b>${esc(proxima.nome_paciente.split(' ')[0])}</b> com ${esc(proxima.nome_medico)} em <b>${fmtDate(proxima.data_consulta)} às ${fmtTime(proxima.horario)}</b>`
    : `<b>${pad(t.agendadas)} consultas</b> aguardam diagnóstico e <b>${pad(t.realizadas)}</b> já foram realizadas`;

  const stat = (icon, label, value, left, right, fill, sup = '') => `
    <article class="card stat">
      <div class="card-head"><h3 class="card-title">${ic(icon)}${label}</h3><a class="card-link" href="#${label === 'Procedimentos realizados' ? 'procedimentos' : label.toLowerCase().split(' ')[0]}">${ic('arrow-up-right')}</a></div>
      <div class="stat-value">${value}${sup ? `<sup>${sup}</sup>` : ''}</div>
      <div class="stat-split"><div><b>${left[0]}</b><span>${left[1]}</span></div><div><b>${right[0]}</b><span>${right[1]}</span></div></div>
      <div class="meter"><span class="seg-lime" style="width:${fill}%"></span><span class="seg-ink"></span><span class="seg-rest"></span></div>
    </article>`;

  const porTipo = TIPOS.map((tipo) => ({ tipo, n: Number(t['tipo_' + tipo.toLowerCase()] || 0) }));
  const maxTipo = Math.max(1, ...porTipo.map((x) => x.n));
  const ultimas = consultas.slice(0, 6);

  return `
  <section class="dash-top">
    ${pageHead('dashboard', `${newButton('consultas', 'Nova consulta')}`)}
    <div class="insight-stack">
      <div class="insight ghost two"></div>
      <div class="insight ghost"></div>
      <div class="insight">
        <span class="insight-tag">${ic('zap')}Agenda da clínica</span>
        <span class="arrow">${ic('arrow-up-right')}</span>
        <h3>${insight}</h3>
      </div>
    </div>
  </section>

  <section class="stats">
    ${stat('users', 'Pacientes', pad(t.pacientes), [pad(pacientesAtendidos), 'Com consultas'], [pad(Math.max(0, t.pacientes - pacientesAtendidos)), 'Sem consultas'], pct(pacientesAtendidos, t.pacientes))}
    ${stat('stethoscope', 'Médicos', pad(t.medicos), [pad(especialidades), 'Especialidades'], [pad(medicosAtivos), 'Com agenda'], pct(medicosAtivos, t.medicos))}
    ${stat('calendar-heart', 'Consultas', pad(t.consultas), [pad(t.agendadas), 'Agendadas'], [pad(t.realizadas), 'Realizadas'], pct(t.realizadas, t.consultas))}
    ${stat('flask-conical', 'Procedimentos realizados', pad(t.procedimentos_realizados), [pad(t.catalogo), 'No catálogo'], [pad(t.prescricoes), 'Prescrições'], pct(t.vinculos, Math.max(t.vinculos, t.consultas)))}
  </section>

  <section class="dash-grid">
    <div class="card">
      <div class="card-head">
        <h3 class="card-title">${ic('calendar-clock')}Próximas e últimas consultas</h3>
        <a href="#consultas" class="btn ghost sm">Ver todas ${ic('arrow-right')}</a>
      </div>
      <div class="table-scroll"><table class="grid compact">
        <thead><tr><th>Paciente</th><th>Data e horário</th><th>Médico</th><th>Tipo</th><th>Situação</th><th></th></tr></thead>
        <tbody>${ultimas.map((c) => `<tr>
          <td>${person(c.nome_paciente, 'Consulta #' + c.codigo_consulta, c.PACIENTE_codigo_paciente)}</td>
          <td class="num">${fmtDate(c.data_consulta)}<span class="sub">${fmtTime(c.horario)}</span></td>
          <td>${esc(c.nome_medico)}<span class="sub">${esc(c.especialidade_principal)}</span></td>
          <td>${badgeTipo(c.tipo_consulta)}</td>
          <td>${statusConsulta(c)}</td>
          <td><div class="actions"><button class="icon-btn sm open" data-record="${c.codigo_consulta}" aria-label="Abrir prontuário">${ic('arrow-up-right')}</button></div></td>
        </tr>`).join('')}</tbody>
      </table>${ultimas.length ? '' : `<div class="empty">${ic('calendar-x')}<p>${state.connected ? 'Nenhuma consulta cadastrada.' : 'Conecte ao MySQL para ver as consultas.'}</p></div>`}</div>
    </div>

    <div class="side-stack">
      <div class="card">
        <div class="card-head"><h3 class="card-title">${ic('chart-no-axes-column')}Consultas por tipo</h3></div>
        ${porTipo.map((x) => `<div class="type-row"><span>${x.tipo.charAt(0) + x.tipo.slice(1).toLowerCase()}</span><span class="bar"><i class="${x.tipo}" style="width:${(x.n / maxTipo) * 100}%"></i></span><b>${x.n}</b></div>`).join('')}
        <div class="revenue"><span class="muted">Faturado em procedimentos</span><b>${money(t.faturamento)}</b></div>
      </div>
      <div class="card quick">
        <div class="card-head"><h3 class="card-title">${ic('sparkles')}Acesso rápido</h3></div>
        <p>Operações de INSERT direto no MySQL.</p>
        <div class="quick-list">
          ${[['pacientes', 'Cadastrar paciente', 'user-plus'], ['medicos', 'Cadastrar médico', 'stethoscope'], ['procedimentos', 'Novo procedimento', 'flask-conical'], ['consultas', 'Agendar consulta', 'calendar-plus']]
            .map(([e, label, i]) => `<button class="quick-item" data-new="${e}"><span class="qi">${ic(i)}</span>${label}${ic('arrow-right')}</button>`).join('')}
        </div>
      </div>
    </div>
  </section>`;
}

// ---------- Páginas de listagem (CRUD) ----------
function filteredRows(entity) {
  const q = state.search.trim().toLowerCase();
  const qd = digits(q);
  return state.data[entity].filter((r) => {
    if (entity === 'consultas') {
      if (state.tipo && r.tipo_consulta !== state.tipo) return false;
      if (state.medico && String(r.MEDICO_codigo_medico) !== state.medico) return false;
    }
    if (entity === 'procedimentos' && state.categoria && r.categoria !== state.categoria) return false;
    if (!q) return true;
    if (entity === 'pacientes') return r.nome_completo.toLowerCase().includes(q) || (qd && digits(r.cpf).includes(qd)) || r.cpf.includes(q);
    return Object.values(r).join(' ').toLowerCase().includes(q);
  });
}

function renderListPage(entity) {
  const placeholder = {
    pacientes: 'Buscar paciente por nome ou CPF…',
    medicos: 'Buscar por nome, CRM ou especialidade…',
    procedimentos: 'Buscar procedimento…',
    consultas: 'Buscar por paciente, médico, motivo ou diagnóstico…',
  }[entity];

  let filters = '';
  if (entity === 'consultas') {
    filters = `<div class="chips">${['', ...TIPOS].map((t) => `<button class="chip ${state.tipo === t ? 'on' : ''}" data-tipo="${t}">${t ? t.charAt(0) + t.slice(1).toLowerCase() : 'Todos'}</button>`).join('')}</div>
      <select class="select-pill" id="medico-filter" aria-label="Filtrar por médico"><option value="">Todos os médicos</option>${state.data.medicos.map((m) => `<option value="${m.codigo_medico}" ${String(m.codigo_medico) === state.medico ? 'selected' : ''}>${esc(m.nome)}</option>`).join('')}</select>`;
  }
  if (entity === 'procedimentos') {
    filters = `<div class="chips">${['', ...CATEGORIAS].map((c) => `<button class="chip ${state.categoria === c ? 'on' : ''}" data-categoria="${esc(c)}">${c || 'Todas'}</button>`).join('')}</div>`;
  }

  return `${pageHead(entity, newButton(entity, entity === 'consultas' ? 'Nova consulta' : `Novo ${ENT[entity].one}`))}
    <div class="toolbar">
      <label class="search">${ic('search')}<input id="search" placeholder="${placeholder}" value="${esc(state.search)}" autocomplete="off" aria-label="${placeholder}"><span class="kbd">tempo real</span></label>
      ${filters}
    </div>
    <div id="list">${renderTable(entity)}</div>`;
}

function renderTable(entity) {
  const rows = filteredRows(entity);
  const empty = state.connected === false ? 'Sem conexão com o MySQL.' : 'Nenhum registro encontrado.';

  if (entity === 'pacientes') {
    return tableShell(['Código', 'Nome completo', 'CPF', 'Nascimento', 'Telefone', 'Endereço', 'Ações'], rows.map((r) => `<tr>
      <td><span class="code">#${r.codigo_paciente}</span></td>
      <td>${person(r.nome_completo, '', r.codigo_paciente)}</td>
      <td class="num">${esc(r.cpf)}</td>
      <td class="num">${fmtDate(r.data_nascimento)}</td>
      <td class="num">${esc(r.telefone)}</td>
      <td><span class="clip" title="${esc(r.endereco)}">${esc(r.endereco)}</span></td>
      <td>${rowActions('pacientes', r)}</td></tr>`).join(''), rows.length, empty);
  }
  if (entity === 'medicos') {
    const count = (id) => state.data.consultas.filter((c) => c.MEDICO_codigo_medico === id).length;
    return tableShell(['Código', 'Médico', 'CRM', 'Especialidade principal', 'Consultas', 'Ações'], rows.map((r) => `<tr>
      <td><span class="code">#${r.codigo_medico}</span></td>
      <td>${person(r.nome, '', r.codigo_medico)}</td>
      <td class="num">${esc(r.crm)}</td>
      <td><span class="badge">${esc(r.especialidade_principal)}</span></td>
      <td class="num">${count(r.codigo_medico)}</td>
      <td>${rowActions('medicos', r)}</td></tr>`).join(''), rows.length, empty);
  }
  if (entity === 'procedimentos') {
    return tableShell(['Código', 'Procedimento', 'Categoria', 'Descrição', 'Ações'], rows.map((r) => `<tr>
      <td><span class="code">#${r.codigo_procedimento}</span></td>
      <td><strong style="font-weight:500">${esc(r.nome)}</strong></td>
      <td>${badgeCat(r.categoria)}</td>
      <td>${r.descricao ? `<span class="clip" style="max-width:380px" title="${esc(r.descricao)}">${esc(r.descricao)}</span>` : '<span class="muted">NULL</span>'}</td>
      <td>${rowActions('procedimentos', r)}</td></tr>`).join(''), rows.length, empty);
  }
  // consultas
  return tableShell(['Código', 'Data · horário', 'Tipo', 'Paciente', 'Médico', 'Motivo', 'Diagnóstico', 'Ações'], rows.map((r) => `<tr>
    <td class="nowrap"><span class="code">#${r.codigo_consulta}</span><span class="sub" title="Procedimentos vinculados · itens de prescrição">${r.total_procedimentos} proc · ${r.total_prescricoes} prescr</span></td>
    <td class="num nowrap">${fmtDate(r.data_consulta)}<span class="sub">${fmtTime(r.horario)}</span></td>
    <td>${badgeTipo(r.tipo_consulta)}</td>
    <td>${person(r.nome_paciente, r.cpf_paciente, r.PACIENTE_codigo_paciente)}</td>
    <td>${esc(r.nome_medico)}<span class="sub">${esc(r.especialidade_principal)}</span></td>
    <td><span class="clip" style="max-width:140px" title="${esc(r.motivo)}">${esc(r.motivo)}</span></td>
    <td>${r.diagnostico ? `<span class="clip" style="max-width:140px" title="${esc(r.diagnostico)}">${esc(r.diagnostico)}</span>` : '<span class="status wait">Aguardando</span>'}</td>
    <td>${rowActions('consultas', r, { open: true })}</td></tr>`).join(''), rows.length, empty, 'wide');
}

// ---------- Formulários (INSERT / UPDATE) ----------
const F = (key, label, type = 'text', opts = {}) => ({ key, label, type, ...opts });

function formFields(entity) {
  if (entity === 'pacientes') return [
    F('nome_completo', 'Nome completo', 'text', { max: 150, full: true, placeholder: 'Ex.: Mariana Costa Almeida' }),
    F('cpf', 'CPF', 'text', { max: 14, placeholder: '000.000.000-00', mask: 'cpf' }),
    F('data_nascimento', 'Data de nascimento', 'date'),
    F('telefone', 'Telefone', 'tel', { max: 20, placeholder: '(00) 00000-0000', mask: 'tel' }),
    F('endereco', 'Endereço', 'text', { max: 255, full: true, placeholder: 'Rua, número, bairro, cidade - UF' }),
  ];
  if (entity === 'medicos') return [
    F('nome', 'Nome do médico', 'text', { max: 150, full: true, placeholder: 'Ex.: Dra. Fernanda Ribeiro Nunes' }),
    F('crm', 'CRM', 'text', { max: 20, placeholder: 'CRM/SC 00000' }),
    F('especialidade_principal', 'Especialidade principal', 'text', { max: 100, placeholder: 'Ex.: Cardiologia', list: 'especialidades' }),
  ];
  if (entity === 'procedimentos') return [
    F('nome', 'Nome do procedimento', 'text', { max: 120, full: true }),
    F('categoria', 'Categoria', 'select', { full: true, options: CATEGORIAS.map((c) => [c, c]) }),
    F('descricao', 'Descrição', 'textarea', { max: 300, full: true, optional: true }),
  ];
  return [ // consultas
    F('PACIENTE_codigo_paciente', 'Paciente', 'select', { options: state.data.pacientes.map((p) => [p.codigo_paciente, `#${p.codigo_paciente} · ${p.nome_completo}`]) }),
    F('MEDICO_codigo_medico', 'Médico', 'select', { options: state.data.medicos.map((m) => [m.codigo_medico, `#${m.codigo_medico} · ${m.nome}`]) }),
    F('data_consulta', 'Data da consulta', 'date'),
    F('horario', 'Horário', 'time'),
    F('tipo_consulta', 'Tipo de consulta', 'select', { full: true, options: TIPOS.map((t) => [t, t]) }),
    F('motivo', 'Motivo', 'textarea', { max: 255, full: true }),
    F('diagnostico', 'Diagnóstico', 'textarea', { max: 500, optional: true }),
    F('observacoes_clinicas', 'Observações clínicas', 'textarea', { max: 500, optional: true }),
  ];
}

function fieldHtml(f, value, { disabled = false, compact = false } = {}) {
  const v = value ?? '';
  const common = `name="${f.key}" id="f-${f.key}" class="input" ${f.optional ? '' : 'required'} ${disabled ? 'disabled' : ''} ${f.max ? `maxlength="${f.max}"` : ''} ${f.mask ? `data-mask="${f.mask}"` : ''}`;
  let control;
  if (f.type === 'select') {
    control = `<select ${common}><option value="">Selecione…</option>${f.options.map(([val, label]) => `<option value="${esc(val)}" ${String(v) === String(val) ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select>`;
  } else if (f.type === 'textarea') {
    control = `<textarea ${common} rows="3" placeholder="${esc(f.placeholder || '')}">${esc(v)}</textarea>`;
  } else {
    const extra = f.type === 'number' ? `min="${f.min ?? 0}" step="${f.step ?? 1}" inputmode="decimal"` : '';
    control = `<input ${common} type="${f.type}" ${extra} ${f.list ? `list="${f.list}"` : ''} placeholder="${esc(f.placeholder || '')}" value="${esc(f.type === 'time' ? fmtTime(v) : v)}">`;
  }
  return `<label class="field ${f.full ? 'full' : ''} ${f.grow ? 'grow' : ''}" for="f-${f.key}">
    <span class="field-label">${esc(f.label)}${f.optional ? '<small>Opcional · vazio = NULL</small>' : compact ? '' : '<small>*</small>'}</span>${control}</label>`;
}

function openForm(entity, row = null) {
  if (state.connected === false) return toast('SEM CONEXÃO', 'Conecte ao MySQL antes de alterar registros.', true);
  if (entity === 'consultas' && (!state.data.pacientes.length || !state.data.medicos.length)) {
    return toast('CONSULTA', 'Cadastre ao menos um paciente e um médico antes de agendar uma consulta.', true);
  }
  state.form = { entity, row };
  const isEdit = Boolean(row);
  const op = $('#form-op');
  op.textContent = isEdit ? 'UPDATE' : 'INSERT';
  op.className = 'op-tag' + (isEdit ? ' update' : '');
  $('#form-title').textContent = (isEdit ? 'Editar ' : entity === 'consultas' ? 'Nova ' : 'Novo ') + ENT[entity].one;
  $('#form-sub').textContent = isEdit ? `${ENT[entity].table} · ${ENT[entity].pk} = ${row[ENT[entity].pk]}` : `Será inserido na tabela ${ENT[entity].table}`;
  $('#form-submit span').textContent = isEdit ? 'Salvar alterações' : 'Cadastrar';
  const defaults = entity === 'consultas' && !isEdit ? { data_consulta: todayISO(), tipo_consulta: 'PRESENCIAL' } : {};
  const especialidades = [...new Set(state.data.medicos.map((m) => m.especialidade_principal))];
  $('#fields').innerHTML = formFields(entity).map((f) => fieldHtml(f, row ? row[f.key] : defaults[f.key])).join('')
    + `<datalist id="especialidades">${especialidades.map((e) => `<option value="${esc(e)}">`).join('')}</datalist>`;
  $('#form-dialog').showModal();
  refreshIcons();
  setTimeout(() => $('#fields .input')?.focus(), 50);
}

function readForm(form) {
  const values = {};
  let valid = true;
  form.querySelectorAll('.input').forEach((el) => {
    if (el.disabled) return;
    values[el.name] = el.value.trim();
    const bad = el.required && !values[el.name];
    el.classList.toggle('invalid', bad);
    if (bad) valid = false;
  });
  return { values, valid };
}

async function submitForm(e) {
  e.preventDefault();
  if (!state.form) return;
  const { entity, row } = state.form;
  const { values, valid } = readForm(e.target);
  if (!valid) return toast('VALIDAÇÃO', 'Preencha os campos obrigatórios destacados.', true);
  const op = row ? 'UPDATE' : 'INSERT';
  const path = '/' + entity + (row ? '/' + row[ENT[entity].pk] : '');
  try {
    const res = await api(path, row ? 'PUT' : 'POST', values);
    const newId = res[ENT[entity].pk];
    toast(`${op} · ${ENT[entity].table}`, res.message + (newId ? ` (${ENT[entity].pk} = ${newId})` : ''));
    $('#form-dialog').close();
    await loadAll({ silent: true });
    if (state.record && entity === 'consultas') await refreshRecord();
  } catch (err) {
    toast(`ERRO MySQL · ${op} ${ENT[entity].table}`, err.message, true);
  }
}

// ---------- Exclusão (DELETE) ----------
function askDelete(entity, row) {
  if (state.connected === false) return toast('SEM CONEXÃO', 'Conecte ao MySQL antes de excluir registros.', true);
  state.deleting = { entity, row };
  const id = row[ENT[entity].pk];
  const c = state.record?.id;
  const texts = {
    pacientes: `Paciente #${id} · ${row.nome_completo}. Se houver consultas vinculadas, o MySQL bloqueará a exclusão (chave estrangeira).`,
    medicos: `Médico #${id} · ${row.nome}. Se houver consultas vinculadas, o MySQL bloqueará a exclusão (chave estrangeira).`,
    procedimentos: `Procedimento #${id} · ${row.nome}. Se estiver vinculado a alguma consulta, a exclusão será bloqueada.`,
    consultas: `Consulta #${id} de ${row.nome_paciente}. Os procedimentos vinculados e os itens de prescrição serão removidos junto (ON DELETE CASCADE).`,
    vinculos: `Remover o vínculo da chave composta (Consulta #${c} + Proc #${id}) · ${row.nome}.`,
    prescricoes: `Excluir o item da chave composta (Consulta #${c} - Item #${id}) · ${row.nome_medicamento}.`,
  };
  $('#delete-title').textContent = `Excluir ${ENT[entity].one}?`;
  $('#delete-text').textContent = texts[entity] + ' Esta ação não pode ser desfeita.';
  $('#delete-dialog').showModal();
}

async function confirmDelete() {
  if (!state.deleting) return;
  const { entity, row } = state.deleting;
  const id = row[ENT[entity].pk];
  const path = entity === 'vinculos' ? `/consultas/${state.record.id}/procedimentos/${id}`
    : entity === 'prescricoes' ? `/consultas/${state.record.id}/prescricoes/${id}`
    : `/${entity}/${id}`;
  try {
    const res = await api(path, 'DELETE');
    toast(`DELETE · ${ENT[entity].table}`, res.message);
    $('#delete-dialog').close();
    state.deleting = null;
    await loadAll({ silent: true });
    if (state.record && (entity === 'vinculos' || entity === 'prescricoes')) await refreshRecord();
  } catch (err) {
    $('#delete-dialog').close();
    toast(`ERRO MySQL · DELETE ${ENT[entity].table}`, err.message, true);
  }
}

// ---------- Prontuário da consulta ----------
async function openRecord(id) {
  try {
    state.record = { id: Number(id), editProc: null, editRx: null };
    await refreshRecord();
    if (!$('#record-dialog').open) $('#record-dialog').showModal();
    $('#record-dialog').scrollTop = 0;
  } catch (err) {
    state.record = null;
    toast('ERRO MySQL · SELECT CONSULTA', err.message, true);
  }
}

async function refreshRecord() {
  const id = state.record.id;
  const [consulta, vinculos, prescricoes] = await Promise.all([
    api(`/consultas/${id}`), api(`/consultas/${id}/procedimentos`), api(`/consultas/${id}/prescricoes`),
  ]);
  Object.assign(state.record, { consulta, vinculos, prescricoes });
  renderRecord();
}

function renderRecord() {
  const dlg = $('#record-dialog');
  const scroll = dlg.scrollTop;
  const { id, consulta: c, vinculos, prescricoes, editProc, editRx } = state.record;
  const firstName = c.nome_paciente.split(' ');
  const proc = editProc ? vinculos.find((v) => v.PROCEDIMENTO_codigo_procedimento === editProc) : null;
  const rx = editRx ? prescricoes.find((p) => p.numero_sequencial === editRx) : null;
  const linked = new Set(vinculos.map((v) => v.PROCEDIMENTO_codigo_procedimento));
  const nextSeq = prescricoes.reduce((m, p) => Math.max(m, p.numero_sequencial), 0) + 1;
  const totalProc = vinculos.reduce((s, v) => s + Number(v.valor_total), 0);

  const procForm = `
    <form class="inline-form proc ${proc ? 'editing' : ''}" id="proc-form" novalidate>
      <div class="form-mode">${proc ? `<span class="op-tag update">UPDATE</span>Editando vínculo <span class="key-chip">Consulta #${id} + Proc #<b>${proc.PROCEDIMENTO_codigo_procedimento}</b></span>` : '<span class="op-tag">INSERT</span>Vincular procedimento do catálogo a esta consulta'}</div>
      ${fieldHtml(F('PROCEDIMENTO_codigo_procedimento', 'Procedimento', 'select', { options: state.data.procedimentos.map((p) => [p.codigo_procedimento, `#${p.codigo_procedimento} · ${p.nome}${!proc && linked.has(p.codigo_procedimento) ? ' (já vinculado)' : ''}`]) }), proc?.PROCEDIMENTO_codigo_procedimento, { disabled: Boolean(proc), compact: true })}
      ${fieldHtml(F('data_realizacao', 'Data de realização', 'date'), proc ? proc.data_realizacao : c.data_consulta, { compact: true })}
      ${fieldHtml(F('quantidade', 'Qtd.', 'number', { min: 1, step: 1 }), proc ? proc.quantidade : 1, { compact: true })}
      ${fieldHtml(F('valor_cobrado', 'Valor unit. (R$)', 'number', { min: 0, step: '0.01', placeholder: '0,00' }), proc?.valor_cobrado, { compact: true })}
      ${fieldHtml(F('resultado', 'Resultado', 'text', { max: 500, optional: true, grow: true, placeholder: 'Opcional' }), proc?.resultado, { compact: true })}
      <div class="inline-actions">
        ${proc ? `<button type="button" class="icon-btn" data-cancel="proc" title="Cancelar edição" aria-label="Cancelar edição">${ic('x')}</button>` : ''}
        <button class="btn ${proc ? 'dark' : 'lime'}" type="submit">${ic(proc ? 'check' : 'link')}${proc ? 'Salvar' : 'Vincular'}</button>
      </div>
    </form>`;

  const rxForm = `
    <form class="inline-form rx ${rx ? 'editing' : ''}" id="rx-form" novalidate>
      <div class="form-mode">${rx ? `<span class="op-tag update">UPDATE</span>Editando <span class="key-chip">Consulta #${id} - Item #<b>${rx.numero_sequencial}</b></span>` : `<span class="op-tag">INSERT</span>Adicionar medicamento · o banco gerará o <span class="seq-preview">${ic('hash')}numero_sequencial = ${nextSeq}</span>`}</div>
      ${fieldHtml(F('nome_medicamento', 'Medicamento', 'text', { max: 120, placeholder: 'Ex.: Dipirona' }), rx?.nome_medicamento, { compact: true })}
      ${fieldHtml(F('dosagem', 'Dosagem', 'text', { max: 50, placeholder: '500 mg' }), rx?.dosagem, { compact: true })}
      ${fieldHtml(F('frequencia', 'Frequência', 'text', { max: 80, placeholder: '1 comprimido a cada 8h' }), rx?.frequencia, { compact: true })}
      ${fieldHtml(F('duracao_tratamento', 'Duração', 'text', { max: 50, placeholder: '7 dias' }), rx?.duracao_tratamento, { compact: true })}
      <div class="inline-actions">
        ${rx ? `<button type="button" class="icon-btn" data-cancel="rx" title="Cancelar edição" aria-label="Cancelar edição">${ic('x')}</button>` : ''}
        <button class="btn ${rx ? 'dark' : 'lime'}" type="submit">${ic(rx ? 'check' : 'plus')}${rx ? 'Salvar' : 'Adicionar'}</button>
      </div>
    </form>`;

  $('#record-body').innerHTML = `
    <header class="record-hero">
      <div class="top">
        <span class="kicker">${ic('clipboard-list')}Prontuário · Consulta #${id}</span>
        <button class="icon-btn" data-close="record-dialog" aria-label="Fechar prontuário">${ic('x')}</button>
      </div>
      <h2>${esc(firstName[0])} <i>${esc(firstName.slice(1).join(' '))}</i></h2>
      <div class="hero-chips">
        <span class="hero-chip key">${ic('key-round')}codigo_consulta = ${id}</span>
        <span class="hero-chip">${ic('calendar')}${fmtDate(c.data_consulta)}</span>
        <span class="hero-chip">${ic('clock')}${fmtTime(c.horario)}</span>
        <span class="hero-chip">${ic(TIPO_ICON[c.tipo_consulta])}${esc(c.tipo_consulta)}</span>
        <span class="hero-chip">${ic('stethoscope')}${esc(c.nome_medico)}</span>
      </div>
    </header>

    <div class="record-body">
      <!-- Bloco A -->
      <section class="card">
        <div class="block-head">
          <div class="block-title"><span class="block-letter">A</span><div><h3>Dados clínicos da consulta</h3><p>Tabela CONSULTA · diagnóstico e observações são opcionais (NULL)</p></div></div>
          ${statusConsulta(c)}
        </div>
        <div class="facts">
          <div class="fact"><span>Paciente</span><b>${esc(c.nome_paciente)}</b><span class="sub" style="text-transform:none;letter-spacing:0">${esc(c.cpf_paciente)}</span></div>
          <div class="fact"><span>Médico</span><b>${esc(c.nome_medico)}</b><span class="sub" style="text-transform:none;letter-spacing:0">${esc(c.especialidade_principal)}</span></div>
          <div class="fact"><span>Data · horário</span><b>${fmtDate(c.data_consulta)} · ${fmtTime(c.horario)}</b></div>
          <div class="fact"><span>Tipo</span><b>${badgeTipo(c.tipo_consulta)}</b></div>
          <div class="fact wide" style="grid-column:1/-1"><span>Motivo</span><b>${esc(c.motivo)}</b></div>
        </div>
        <form id="clinical-form" novalidate>
          <div class="form-grid">
            ${fieldHtml(F('diagnostico', 'Diagnóstico', 'textarea', { max: 500, optional: true, placeholder: 'Preencha após o atendimento' }), c.diagnostico)}
            ${fieldHtml(F('observacoes_clinicas', 'Observações clínicas', 'textarea', { max: 500, optional: true, placeholder: 'Condutas, orientações, retorno…' }), c.observacoes_clinicas)}
          </div>
          <div class="modal-actions" style="margin-top:14px"><button class="btn dark" type="submit">${ic('save')}Salvar dados clínicos<span class="op-tag" style="margin-left:4px">UPDATE</span></button></div>
        </form>
      </section>

      <!-- Bloco B -->
      <section class="card">
        <div class="block-head">
          <div class="block-title"><span class="block-letter">B</span><div><h3>Procedimentos da consulta</h3><p>Entidade associativa CONSULTA_PROCEDIMENTO (N:N)</p></div></div>
          <span class="pk-note">${ic('key-round')}PK composta (CONSULTA_codigo_consulta, PROCEDIMENTO_codigo_procedimento)</span>
        </div>
        ${procForm}
        <div class="table-scroll"><table class="grid">
          <thead><tr><th>Chave composta</th><th>Procedimento</th><th>Realização</th><th>Qtd.</th><th>Valor unit.</th><th>Valor total</th><th>Resultado</th><th style="text-align:right">Ações</th></tr></thead>
          <tbody>${vinculos.map((v) => `<tr>
            <td><span class="key-chip">Consulta #${id} + Proc #<b>${v.PROCEDIMENTO_codigo_procedimento}</b></span></td>
            <td><strong style="font-weight:500">${esc(v.nome)}</strong><span class="sub">${esc(v.categoria)}</span></td>
            <td class="num">${fmtDate(v.data_realizacao)}</td>
            <td class="num">${v.quantidade}</td>
            <td class="num">${money(v.valor_cobrado)}</td>
            <td class="num"><b style="font-weight:600">${money(v.valor_total)}</b></td>
            <td>${v.resultado ? `<span class="clip" style="max-width:200px" title="${esc(v.resultado)}">${esc(v.resultado)}</span>` : '<span class="status wait">Pendente</span>'}</td>
            <td>${rowActions('vinculos', v)}</td></tr>`).join('')}</tbody>
        </table>${vinculos.length ? `<div class="total-line"><span class="muted">Total da consulta</span><b>${money(totalProc)}</b></div>` : `<div class="empty">${ic('flask-conical')}<p>Nenhum procedimento vinculado a esta consulta.</p></div>`}</div>
      </section>

      <!-- Bloco C -->
      <section class="card">
        <div class="block-head">
          <div class="block-title"><span class="block-letter">C</span><div><h3>Prescrição médica</h3><p>Entidade fraca ITEM_PRESCRICAO · depende da CONSULTA</p></div></div>
          <span class="pk-note">${ic('key-round')}PK composta (numero_sequencial, CONSULTA_codigo_consulta)</span>
        </div>
        ${rxForm}
        <div class="table-scroll"><table class="grid">
          <thead><tr><th>Seq.</th><th>Chave composta</th><th>Medicamento</th><th>Dosagem</th><th>Frequência</th><th>Duração</th><th style="text-align:right">Ações</th></tr></thead>
          <tbody>${prescricoes.map((p) => `<tr>
            <td><span class="seq-ball">${p.numero_sequencial}</span></td>
            <td><span class="key-chip">Consulta #${id} - Item #<b>${p.numero_sequencial}</b></span></td>
            <td><strong style="font-weight:500">${esc(p.nome_medicamento)}</strong></td>
            <td>${esc(p.dosagem)}</td>
            <td>${esc(p.frequencia)}</td>
            <td>${esc(p.duracao_tratamento)}</td>
            <td>${rowActions('prescricoes', p)}</td></tr>`).join('')}</tbody>
        </table>${prescricoes.length ? '' : `<div class="empty">${ic('pill')}<p>Nenhum medicamento prescrito nesta consulta.</p></div>`}</div>
      </section>
    </div>`;
  refreshIcons();
  dlg.scrollTop = scroll;
}

async function saveClinical(form) {
  const c = state.record.consulta;
  const values = Object.fromEntries(new FormData(form));
  const body = {
    data_consulta: c.data_consulta, horario: c.horario, tipo_consulta: c.tipo_consulta, motivo: c.motivo,
    PACIENTE_codigo_paciente: c.PACIENTE_codigo_paciente, MEDICO_codigo_medico: c.MEDICO_codigo_medico,
    diagnostico: values.diagnostico, observacoes_clinicas: values.observacoes_clinicas,
  };
  try {
    const res = await api(`/consultas/${c.codigo_consulta}`, 'PUT', body);
    toast('UPDATE · CONSULTA', res.message);
    await Promise.all([refreshRecord(), loadAll({ silent: true })]);
  } catch (err) {
    toast('ERRO MySQL · UPDATE CONSULTA', err.message, true);
  }
}

async function saveProc(form) {
  const r = state.record;
  const { values, valid } = readForm(form);
  if (!valid) return toast('VALIDAÇÃO', 'Informe procedimento, data, quantidade e valor cobrado.', true);
  const editing = r.editProc;
  const op = editing ? 'UPDATE' : 'INSERT';
  try {
    const res = editing
      ? await api(`/consultas/${r.id}/procedimentos/${editing}`, 'PUT', values)
      : await api(`/consultas/${r.id}/procedimentos`, 'POST', values);
    toast(`${op} · CONSULTA_PROCEDIMENTO`, `${res.message} Chave (Consulta #${r.id} + Proc #${editing || values.PROCEDIMENTO_codigo_procedimento}).`);
    r.editProc = null;
    await Promise.all([refreshRecord(), loadAll({ silent: true })]);
  } catch (err) {
    toast(`ERRO MySQL · ${op} CONSULTA_PROCEDIMENTO`, err.message, true);
  }
}

async function saveRx(form) {
  const r = state.record;
  const { values, valid } = readForm(form);
  if (!valid) return toast('VALIDAÇÃO', 'Preencha medicamento, dosagem, frequência e duração.', true);
  const editing = r.editRx;
  const op = editing ? 'UPDATE' : 'INSERT';
  try {
    const res = editing
      ? await api(`/consultas/${r.id}/prescricoes/${editing}`, 'PUT', values)
      : await api(`/consultas/${r.id}/prescricoes`, 'POST', values);
    toast(`${op} · ITEM_PRESCRICAO`, editing ? `${res.message} Chave (Consulta #${r.id} - Item #${editing}).` : `${res.message} numero_sequencial gerado: #${res.numero_sequencial}.`);
    r.editRx = null;
    await Promise.all([refreshRecord(), loadAll({ silent: true })]);
  } catch (err) {
    toast(`ERRO MySQL · ${op} ITEM_PRESCRICAO`, err.message, true);
  }
}

// ---------- Máscaras ----------
function applyMask(el) {
  const d = digits(el.value).slice(0, 11);
  if (el.dataset.mask === 'cpf') {
    el.value = d.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d{1,2})$/, '.$1-$2');
  } else if (el.dataset.mask === 'tel') {
    if (d.length <= 2) el.value = d.replace(/^(\d{1,2})/, '($1');
    else if (d.length <= 6) el.value = d.replace(/^(\d{2})(\d+)/, '($1) $2');
    else if (d.length <= 10) el.value = d.replace(/^(\d{2})(\d{4})(\d+)/, '($1) $2-$3');
    else el.value = d.replace(/^(\d{2})(\d{5})(\d{4})/, '($1) $2-$3');
  }
}

// ---------- Eventos ----------
function findRow(entity, id) {
  const rows = entity === 'vinculos' || entity === 'prescricoes' ? state.record?.[entity] || [] : state.data[entity];
  return rows.find((r) => Number(r[ENT[entity].pk]) === Number(id));
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.close) $('#' + b.dataset.close).close();
  if (b.dataset.new) openForm(b.dataset.new);
  if (b.dataset.record) openRecord(b.dataset.record);
  if (b.dataset.tipo !== undefined) { state.tipo = b.dataset.tipo; render(); }
  if (b.dataset.categoria !== undefined) { state.categoria = b.dataset.categoria; render(); }
  if (b.dataset.cancel === 'proc') { state.record.editProc = null; renderRecord(); }
  if (b.dataset.cancel === 'rx') { state.record.editRx = null; renderRecord(); }
  if (b.dataset.edit || b.dataset.delete) {
    const entity = b.dataset.edit || b.dataset.delete;
    const row = findRow(entity, b.dataset.id);
    if (!row) return;
    if (b.dataset.delete) return askDelete(entity, row);
    if (entity === 'vinculos') { state.record.editProc = row.PROCEDIMENTO_codigo_procedimento; renderRecord(); $('#proc-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    if (entity === 'prescricoes') { state.record.editRx = row.numero_sequencial; renderRecord(); $('#rx-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    openForm(entity, row);
  }
});

document.addEventListener('submit', (e) => {
  if (e.target.id === 'clinical-form') { e.preventDefault(); saveClinical(e.target); }
  if (e.target.id === 'proc-form') { e.preventDefault(); saveProc(e.target); }
  if (e.target.id === 'rx-form') { e.preventDefault(); saveRx(e.target); }
});

document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.dataset?.mask) applyMask(el);
  if (el.classList?.contains('invalid') && el.value.trim()) el.classList.remove('invalid');
  if (el.id === 'search') {
    state.search = el.value;
    $('#list').innerHTML = renderTable(state.view);
    refreshIcons();
  }
});

document.addEventListener('change', (e) => {
  if (e.target.id === 'medico-filter') { state.medico = e.target.value; $('#list').innerHTML = renderTable('consultas'); refreshIcons(); }
});

$('#entity-form').addEventListener('submit', submitForm);
$('#confirm-delete').addEventListener('click', confirmDelete);
$('#record-dialog').addEventListener('close', () => { state.record = null; });
$('#refresh').addEventListener('click', async () => { await loadAll(); toast('SELECT', 'Dados recarregados do MySQL.'); });
$('#menu').addEventListener('click', () => $('#sidebar').classList.toggle('open'));
$('#scrim').addEventListener('click', () => $('#sidebar').classList.remove('open'));

function navigate() {
  const view = location.hash.slice(1);
  state.view = NAV.some((n) => n.view === view) ? view : 'dashboard';
  state.search = ''; state.tipo = ''; state.medico = ''; state.categoria = '';
  $('#sidebar').classList.remove('open');
  render();
  window.scrollTo({ top: 0 });
}
window.addEventListener('hashchange', navigate);

const hojeTexto = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
$('#today').textContent = hojeTexto.charAt(0).toUpperCase() + hojeTexto.slice(1);
navigate();
checkStatus().then(() => loadAll());
setInterval(checkStatus, 20000);
