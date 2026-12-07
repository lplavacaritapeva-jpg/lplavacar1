import { useEffect, useMemo, useState } from 'react';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import './App.css';

const demoServices = [
  { id: 'demo-1', name: 'Lavagem completa', description: 'Limpeza externa e interna com acabamento cuidadoso.', price_cents: 8000, duration_min: 60, active: true },
  { id: 'demo-2', name: 'Higienização interna', description: 'Limpeza detalhada de bancos, carpetes e painéis.', price_cents: 18000, duration_min: 120, active: true },
  { id: 'demo-3', name: 'Polimento e proteção', description: 'Brilho e proteção para a pintura do veículo.', price_cents: 25000, duration_min: 180, active: true },
  { id: 'demo-4', name: 'Detalhamento automotivo', description: 'Atenção especial aos detalhes do seu veículo.', price_cents: 22000, duration_min: 150, active: true },
];
const modules = [
  { id: 'overview', label: 'Visão geral', icon: '▦' },
  { id: 'appointments', label: 'Agendamentos', icon: '▣' },
  { id: 'services', label: 'Serviços', icon: '✧' },
  { id: 'customers', label: 'Clientes', icon: '♙' },
  { id: 'vehicles', label: 'Veículos', icon: '▱' },
  { id: 'payments', label: 'Pagamentos', icon: '＄' },
  { id: 'products', label: 'Produtos e estoque', icon: '▤' },
  { id: 'expenses', label: 'Despesas', icon: '↘' },
];
const titles = Object.fromEntries(modules.map(x => [x.id, x.label]));
const money = cents => Number(cents || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dateTime = value => value ? new Date(value).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—';

function App() {
  const [services, setServices] = useState(demoServices);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Tudo');
  const [mobileMenu, setMobileMenu] = useState(false);
  const [screen, setScreen] = useState('site');
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [activeModule, setActiveModule] = useState('overview');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [records, setRecords] = useState([]);
  const [recordsLoading, setRecordsLoading] = useState(false);
  const [appointmentForm, setAppointmentForm] = useState({ customer_name: '', phone: '', vehicle: '', plate: '', start_at: '', service_id: '' });
  const [serviceForm, setServiceForm] = useState({ name: '', description: '', price: '', duration: '60', active: true });
  const [editingService, setEditingService] = useState(null);

  useEffect(() => {
    if (!isSupabaseConfigured) { setAuthReady(true); return; }
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setAuthReady(true); });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => setSession(nextSession));
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => { loadPublicServices(); }, []);
  async function loadPublicServices() {
    if (!isSupabaseConfigured) return;
    const { data, error } = await supabase.from('services').select('*').eq('active', true);
    if (!error && data?.length) setServices(data);
  }

  async function loadRecords(table) {
    if (!session || !isSupabaseConfigured) return;
    setRecordsLoading(true); setRecords([]); setNotice('');
    const { data, error } = await supabase.from(table).select('*').limit(100);
    if (error) setNotice(`Não foi possível carregar ${titles[table] || table}: ${error.message}`);
    else setRecords(data || []);
    setRecordsLoading(false);
  }

  useEffect(() => {
    if (session && activeModule !== 'overview' && activeModule !== 'services') loadRecords(activeModule);
  }, [session, activeModule]);

  const categories = useMemo(() => ['Tudo', ...new Set(services.map(s => s.category).filter(Boolean))], [services]);
  const visibleServices = useMemo(() => services.filter(s =>
    (selectedCategory === 'Tudo' || !s.category || s.category === selectedCategory) &&
    `${s.name} ${s.description || ''}`.toLowerCase().includes(search.toLowerCase())
  ), [services, selectedCategory, search]);

  function openAdmin() { setNotice(''); setScreen(session ? 'admin' : 'login'); setMobileMenu(false); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  async function signIn(event) {
    event.preventDefault();
    if (!isSupabaseConfigured) { setNotice('As variáveis do Supabase ainda não foram configuradas na Vercel.'); return; }
    setBusy(true); setNotice('');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) setNotice(error.message);
    else { setScreen('admin'); setActiveModule('overview'); }
  }
  async function signOut() {
    await supabase.auth.signOut(); setSession(null); setScreen('site'); setActiveModule('overview'); setPassword('');
  }
  async function saveService(event) {
    event.preventDefault(); setBusy(true); setNotice('');
    const payload = { name: serviceForm.name.trim(), description: serviceForm.description.trim(), price_cents: Math.round(Number(serviceForm.price || 0) * 100), duration_min: Number(serviceForm.duration || 60), active: serviceForm.active };
    const result = editingService
      ? await supabase.from('services').update(payload).eq('id', editingService)
      : await supabase.from('services').insert(payload);
    setBusy(false);
    if (result.error) { setNotice(result.error.message); return; }
    setNotice('Serviço salvo com sucesso.'); setEditingService(null);
    setServiceForm({ name: '', description: '', price: '', duration: '60', active: true });
    await loadPublicServices();
  }
  function editService(item) {
    setEditingService(item.id);
    setServiceForm({ name: item.name || '', description: item.description || '', price: (Number(item.price_cents || 0) / 100).toFixed(2), duration: String(item.duration_min || 60), active: Boolean(item.active) });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  async function deleteService(id) {
    if (!window.confirm('Deseja realmente excluir este serviço?')) return;
    const { error } = await supabase.from('services').delete().eq('id', id);
    setNotice(error?.message || 'Serviço excluído.'); await loadPublicServices();
  }
  async function submitAppointment(event) {
    event.preventDefault();
    if (!isSupabaseConfigured) { setNotice('O agendamento online ficará disponível assim que o Supabase estiver configurado.'); return; }
    const chosen = services.find(s => String(s.id) === String(appointmentForm.service_id));
    if (!chosen) { setNotice('Selecione um serviço.'); return; }
    const start = new Date(appointmentForm.start_at);
    const end = new Date(start.getTime() + Number(chosen.duration_min || 60) * 60000);
    setBusy(true);
    const { error } = await supabase.from('appointments').insert({
      customer_name: appointmentForm.customer_name, phone: appointmentForm.phone,
      vehicle: appointmentForm.vehicle, plate: appointmentForm.plate,
      start_at: start.toISOString(), end_at: end.toISOString(), status: 'pending', total_cents: chosen.price_cents || 0,
    });
    setBusy(false);
    if (error) setNotice(error.message);
    else { setNotice('Solicitação enviada! Nossa equipe entrará em contato para confirmar.'); setAppointmentForm({ customer_name: '', phone: '', vehicle: '', plate: '', start_at: '', service_id: '' }); }
  }

  if (screen === 'login') return <LoginScreen email={email} setEmail={setEmail} password={password} setPassword={setPassword} onSubmit={signIn} onBack={() => setScreen('site')} busy={busy} notice={notice} configured={isSupabaseConfigured} authReady={authReady} />;
  if (screen === 'admin' && session) return <AdminDashboard
    activeModule={activeModule} setActiveModule={setActiveModule} onBack={() => setScreen('site')} onSignOut={signOut}
    services={services} serviceForm={serviceForm} setServiceForm={setServiceForm} editingService={editingService}
    onSaveService={saveService} onEditService={editService} onDeleteService={deleteService} busy={busy}
    records={records} recordsLoading={recordsLoading} notice={notice} onRefresh={() => loadRecords(activeModule)}
  />;

  return <main className="site-shell">
    <header className="site-header" id="inicio">
      <a className="logo-link" href="#inicio" aria-label="LP Lava Car Express - início"><img src="/logo.png" alt="LP Lava Car Express" /></a>
      <button className="mobile-menu-toggle" onClick={() => setMobileMenu(v => !v)} aria-label="Abrir menu" aria-expanded={mobileMenu}>{mobileMenu ? '✕' : '☰'}</button>
      <nav className={`site-nav ${mobileMenu ? 'is-open' : ''}`}>
        <a href="#inicio" onClick={() => setMobileMenu(false)}>Início</a><a href="#servicos" onClick={() => setMobileMenu(false)}>Serviços</a><a href="#agendar" onClick={() => setMobileMenu(false)}>Agendar</a><a href="#sobre" onClick={() => setMobileMenu(false)}>Sobre</a>
      </nav>
      <button className="header-cta" onClick={() => document.getElementById('agendar')?.scrollIntoView({ behavior: 'smooth' })}>Agendar serviço <span>↗</span></button>
    </header>

    <section className="hero-section">
      <div className="hero-inner"><p className="eyebrow">Cuidado automotivo desde 2020</p><h1>Seu carro merece<br /><span>esse cuidado.</span></h1>
        <p className="hero-copy">Seu veículo em boas mãos. Conheça nossos serviços de lavagem, estética e detalhamento automotivo.</p>
        <div className="hero-actions"><a className="button-primary" href="#agendar">Agendar agora <span>↗</span></a><a className="button-quiet" href="#servicos">Conhecer serviços</a></div>
        <div className="hero-proof"><span>✦ Atendimento cuidadoso</span><span>✦ Qualidade em cada detalhe</span></div>
      </div>
      <div className="hero-visual"><img src="/hero.png" alt="Detalhamento e cuidado automotivo" /></div>
    </section>

    <section className="services-section" id="servicos"><div className="section-title"><div><p className="eyebrow">LP Lava Car Express</p><h2>Explore nossos cuidados</h2><p>Encontre o serviço ideal para o seu veículo.</p></div><label className="service-search"><span>⌕</span><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar serviço" /></label></div>
      <div className="category-row">{categories.map(c => <button key={c} className={selectedCategory === c ? 'active' : ''} onClick={() => setSelectedCategory(c)}>{c}</button>)}</div>
      <div className="service-grid">{visibleServices.map((item, index) => <article className="service-card" key={item.id}><div className={`service-art art-${index % 4}`}><span>{['✧', '◈', '✦', '◇'][index % 4]}</span></div><div className="service-card-content"><div className="service-meta"><span>{item.category || 'Cuidado automotivo'}</span><span>{item.duration_min || 60} min</span></div><h3>{item.name}</h3><p>{item.description}</p><div className="service-bottom"><strong>{money(item.price_cents)}</strong><a href="#agendar" onClick={() => setAppointmentForm(v => ({ ...v, service_id: String(item.id) }))}>Agendar ↗</a></div></div></article>)}</div>
      {!visibleServices.length && <p className="empty-state">Nenhum serviço encontrado.</p>}
    </section>

    <section className="booking-section" id="agendar"><div className="booking-intro"><p className="eyebrow">Vamos cuidar do seu carro?</p><h2>Agende seu<br /><span>atendimento.</span></h2><p>Preencha seus dados e nossa equipe entrará em contato para confirmar o melhor horário.</p><div className="booking-note">✦ Seu horário será confirmado pela nossa equipe.</div></div>
      <form className="booking-form" onSubmit={submitAppointment}><div className="form-heading"><h3>Solicitar agendamento</h3><p>Campos com * são obrigatórios.</p></div>
        <label>Nome completo *<input required value={appointmentForm.customer_name} onChange={e => setAppointmentForm(v => ({ ...v, customer_name: e.target.value }))} placeholder="Seu nome" /></label>
        <label>WhatsApp *<input required value={appointmentForm.phone} onChange={e => setAppointmentForm(v => ({ ...v, phone: e.target.value }))} placeholder="(00) 00000-0000" /></label>
        <label>Veículo *<input required value={appointmentForm.vehicle} onChange={e => setAppointmentForm(v => ({ ...v, vehicle: e.target.value }))} placeholder="Ex.: Onix 2022" /></label>
        <label>Placa<input value={appointmentForm.plate} onChange={e => setAppointmentForm(v => ({ ...v, plate: e.target.value }))} placeholder="ABC-1D23" /></label>
        <label>Serviço *<select required value={appointmentForm.service_id} onChange={e => setAppointmentForm(v => ({ ...v, service_id: e.target.value }))}><option value="">Selecione um serviço</option>{services.map(s => <option key={s.id} value={s.id}>{s.name} — {money(s.price_cents)}</option>)}</select></label>
        <label>Data e horário desejados *<input required type="datetime-local" min={new Date().toISOString().slice(0, 16)} value={appointmentForm.start_at} onChange={e => setAppointmentForm(v => ({ ...v, start_at: e.target.value }))} /></label>
        <button className="button-primary form-submit" disabled={busy}>{busy ? 'Enviando…' : 'Enviar solicitação ↗'}</button>{notice && <p className="form-notice">{notice}</p>}
      </form>
    </section>

    <footer className="site-footer" id="sobre"><div className="footer-brand"><img src="/logo.png" alt="LP Lava Car Express" /><p>Cuidado e qualidade em cada detalhe.</p></div><div className="footer-links"><a href="#inicio">Início</a><a href="#servicos">Serviços</a><a href="#agendar">Agendamento</a><button onClick={openAdmin}>Área administrativa</button></div><div className="footer-bottom"><span>© {new Date().getFullYear()} LP Lava Car Express</span><span>Feito para cuidar do seu carro.</span></div></footer>
    <button className="admin-float" onClick={openAdmin} aria-label="Acessar painel administrativo">⚙ <span>Admin</span></button>
  </main>;
}

function LoginScreen({ email, setEmail, password, setPassword, onSubmit, onBack, busy, notice, configured, authReady }) {
  return <main className="login-page"><button className="login-back" onClick={onBack}>← Voltar ao site</button><form className="login-card" onSubmit={onSubmit}><img src="/logo.png" alt="LP Lava Car Express" /><p className="eyebrow">Área restrita</p><h1>Acesso administrativo</h1><p>Entre com seu e-mail e senha cadastrados no Supabase Auth.</p>
    {!configured && <div className="alert">Configure VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY na Vercel.</div>}
    <label>E-mail<input type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} placeholder="seuemail@exemplo.com" /></label>
    <label>Senha<input type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} placeholder="Sua senha" /></label>
    <button className="button-primary login-submit" disabled={busy || !configured || !authReady}>{busy ? 'Entrando…' : 'Entrar no painel ↗'}</button>
    {notice && <div className="alert">{notice}</div>}
    <small>O acesso depende de sua conta estar cadastrada na tabela de administradores e das políticas RLS do banco.</small>
  </form></main>;
}

function AdminDashboard({ activeModule, setActiveModule, onBack, onSignOut, services, serviceForm, setServiceForm, editingService, onSaveService, onEditService, onDeleteService, busy, records, recordsLoading, notice, onRefresh }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState('overview');
  const activeLabel = titles[activeModule] || 'Painel';
  function navigate(id) { setActiveModule(id); setSidebarOpen(false); setMobileTab(id); }
  return <main className="dashboard-shell">
    <aside className={`dashboard-sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}><div className="dashboard-brand"><img src="/logo.png" alt="LP Lava Car" /><span>PAINEL DE CONTROLE</span></div><nav>{modules.map(m => <button key={m.id} className={activeModule === m.id ? 'selected' : ''} onClick={() => navigate(m.id)}><span className="nav-icon">{m.icon}</span>{m.label}</button>)}</nav><div className="sidebar-bottom"><button onClick={onBack}>↗ Ver site</button><button onClick={onSignOut}>⇥ Sair da conta</button></div></aside>
    <div className="dashboard-main"><header className="dashboard-topbar"><button className="sidebar-toggle" onClick={() => setSidebarOpen(v => !v)} aria-label="Abrir menu">☰</button><div><p className="eyebrow">LP Lava Car Express</p><h1>{activeLabel}</h1></div><button className="topbar-site" onClick={onBack}>Ver site ↗</button></header>
      {notice && <div className="dashboard-alert">{notice}</div>}
      {activeModule === 'overview' && <section className="dashboard-content"><div className="welcome-panel"><div><p className="eyebrow">Bem-vindo de volta</p><h2>Seu negócio, em um só lugar.</h2><p>Acompanhe a operação e gerencie as informações do Lava Car.</p></div><span className="welcome-symbol">✦</span></div><div className="metric-grid"><article><span>Serviços disponíveis</span><strong>{services.length}</strong><small>Catálogo atual</small></article><article><span>Módulos do sistema</span><strong>{modules.length - 1}</strong><small>Gestão operacional</small></article><article><span>Integração</span><strong className="metric-status">{isSupabaseConfigured ? 'Conectada*' : 'Pendente'}</strong><small>*Configuração de acesso; valide os dados em cada módulo</small></article></div><div className="quick-panel"><div><h3>Acesso rápido</h3><p>Escolha uma área para começar a administrar.</p></div><div className="quick-grid">{modules.filter(m => m.id !== 'overview').map(m => <button key={m.id} onClick={() => navigate(m.id)}><span>{m.icon}</span>{m.label}<b>→</b></button>)}</div></div></section>}
      {activeModule === 'services' && <section className="dashboard-content"><div className="admin-section-card"><div className="card-heading"><div><h2>{editingService ? 'Editar serviço' : 'Cadastrar serviço'}</h2><p>Os serviços ativos aparecem no site público.</p></div></div><form className="admin-form-grid" onSubmit={onSaveService}><label>Nome do serviço<input required value={serviceForm.name} onChange={e => setServiceForm(v => ({ ...v, name: e.target.value }))} /></label><label>Preço (R$)<input type="number" min="0" step="0.01" value={serviceForm.price} onChange={e => setServiceForm(v => ({ ...v, price: e.target.value }))} /></label><label>Duração (minutos)<input type="number" min="1" value={serviceForm.duration} onChange={e => setServiceForm(v => ({ ...v, duration: e.target.value }))} /></label><label className="wide-field">Descrição<textarea rows="3" value={serviceForm.description} onChange={e => setServiceForm(v => ({ ...v, description: e.target.value }))} /></label><label className="checkbox-field"><input type="checkbox" checked={serviceForm.active} onChange={e => setServiceForm(v => ({ ...v, active: e.target.checked }))} /> Serviço ativo</label><div className="form-buttons"><button className="button-primary" disabled={busy}>{busy ? 'Salvando…' : 'Salvar serviço'}</button>{editingService && <button type="button" className="button-secondary" onClick={() => { setServiceForm({ name: '', description: '', price: '', duration: '60', active: true }); }}>Limpar edição</button>}</div></form></div><div className="admin-section-card"><div className="card-heading"><div><h2>Serviços cadastrados</h2><p>{services.length} serviços carregados</p></div></div><div className="responsive-table"><table><thead><tr><th>Serviço</th><th>Preço</th><th>Duração</th><th>Status</th><th>Ações</th></tr></thead><tbody>{services.map(s => <tr key={s.id}><td><strong>{s.name}</strong><small>{s.description}</small></td><td>{money(s.price_cents)}</td><td>{s.duration_min || 60} min</td><td><span className={`status-pill ${s.active ? 'status-active' : 'status-inactive'}`}>{s.active ? 'Ativo' : 'Inativo'}</span></td><td className="actions-cell"><button onClick={() => onEditService(s)}>Editar</button><button className="delete-action" onClick={() => onDeleteService(s.id)}>Excluir</button></td></tr>)}</tbody></table></div></div></section>}
      {activeModule !== 'overview' && activeModule !== 'services' && <section className="dashboard-content"><div className="admin-section-card"><div className="card-heading"><div><h2>{activeLabel}</h2><p>Consulta dos registros disponíveis no banco de dados.</p></div><button className="button-secondary" onClick={onRefresh}>↻ Atualizar</button></div>{recordsLoading ? <div className="loading-state">Carregando dados…</div> : records.length === 0 ? <div className="empty-admin"><span>▤</span><h3>Nenhum registro para exibir</h3><p>Não há dados cadastrados ou a política de acesso do Supabase não permitiu a consulta.</p></div> : <div className="responsive-table"><table><thead><tr>{Object.keys(records[0]).slice(0, 8).map(k => <th key={k}>{k.replaceAll('_', ' ')}</th>)}</tr></thead><tbody>{records.map((r, i) => <tr key={r.id || i}>{Object.keys(records[0]).slice(0, 8).map(k => <td key={k}>{r[k] == null ? '—' : typeof r[k] === 'object' ? JSON.stringify(r[k]) : String(r[k])}</td>)}</tr>)}</tbody></table></div>}</div></section>}
      <footer className="dashboard-footer">LP Lava Car Express · Painel administrativo</footer>
    </div>
    <nav className="dashboard-mobile-nav">{modules.slice(0, 5).map(m => <button key={m.id} className={activeModule === m.id ? 'selected' : ''} onClick={() => navigate(m.id)}><span>{m.icon}</span><small>{m.label === 'Visão geral' ? 'Início' : m.label}</small></button>)}<button onClick={() => setSidebarOpen(v => !v)}><span>•••</span><small>Mais</small></button></nav>
  </main>;
}

export default App;
