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
  { id: 'vehicles', label: 'Veículos dos clientes', icon: '▱' },
  { id: 'sale_vehicles', label: 'Veículos da LP à venda', icon: '🚘' },
  { id: 'sales', label: 'Vendas', icon: '▣' },
  { id: 'store_orders', label: 'Pedidos da loja', icon: '🛍' },
  { id: 'payments', label: 'Pagamentos', icon: '＄' },
  { id: 'products', label: 'Produtos e estoque', icon: '▤' },
  { id: 'expenses', label: 'Despesas', icon: '↘' },
];
const titles = Object.fromEntries(modules.map(x => [x.id, x.label]));
const money = cents => (Number(cents || 0) / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dateTime = value => value ? new Date(value).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—';
async function optimizeVehiclePhoto(file) {
  if (!file || !file.type.startsWith('image/')) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const maxSide = 1800;
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) { bitmap.close?.(); return file; }
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', 0.82));
    if (!blob) return file;
    const base = (file.name || 'veiculo').replace(/\.[^.]+$/, '');
    return new File([blob], `${base}.webp`, { type: 'image/webp', lastModified: Date.now() });
  } catch { return file; }
}


function App() {
  const [services, setServices] = useState(demoServices);
  const [publicProducts, setPublicProducts] = useState([]);
  const [saleVehicles, setSaleVehicles] = useState([]);
  const [saleVehiclesLoading, setSaleVehiclesLoading] = useState(true);
  const [saleVehiclesError, setSaleVehiclesError] = useState('');
  const [vehicleGallery, setVehicleGallery] = useState(null);
  const [storeCart, setStoreCart] = useState([]);
  const [storeCustomer, setStoreCustomer] = useState({ name: '', phone: '' });
  const [storeNotice, setStoreNotice] = useState('');
  const [storeOrderMessage, setStoreOrderMessage] = useState('');
  const [storeOrderBusy, setStoreOrderBusy] = useState(false);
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
  const [serviceForm, setServiceForm] = useState({ name: '', description: '', price: '', duration: '60', active: true, image_url: '' });
  const [serviceImageFile, setServiceImageFile] = useState(null);
  const [editingService, setEditingService] = useState(null);

  useEffect(() => {
    if (!isSupabaseConfigured) { setAuthReady(true); return; }
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setAuthReady(true); });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => setSession(nextSession));
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    loadPublicServices();
    loadPublicProducts();
    loadSaleVehicles();

    if (!isSupabaseConfigured) return undefined;

    // Sincroniza serviços, produtos e veículos entre o site e o painel.
    // O polling é uma rede de segurança caso alguma tabela ainda não esteja
    // habilitada na publicação do Supabase Realtime.
    const channel = supabase
      .channel('public-catalog-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'services' }, () => loadPublicServices())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, () => loadPublicProducts())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sale_vehicles' }, () => loadSaleVehicles({ showLoading: false }))
      .subscribe();

    const refreshPublicData = () => {
      if (document.visibilityState !== 'visible') return;
      loadPublicServices();
      loadPublicProducts();
      loadSaleVehicles({ showLoading: false });
    };
    const refreshTimer = window.setInterval(refreshPublicData, 15000);

    // Celulares suspendem timers em segundo plano; sincroniza ao voltar.
    const refreshWhenVisible = refreshPublicData;
    document.addEventListener('visibilitychange', refreshWhenVisible);
    window.addEventListener('focus', refreshWhenVisible);
    window.addEventListener('pageshow', refreshWhenVisible);

    return () => {
      window.clearInterval(refreshTimer);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
      window.removeEventListener('focus', refreshWhenVisible);
      window.removeEventListener('pageshow', refreshWhenVisible);
      supabase.removeChannel(channel);
    };
  }, []);

  async function loadSaleVehicles({ showLoading = true } = {}) {
    if (showLoading) setSaleVehiclesLoading(true);
    setSaleVehiclesError('');
    if (!isSupabaseConfigured) {
      setSaleVehiclesError('Não foi possível conectar ao catálogo de veículos.');
      setSaleVehiclesLoading(false);
      return;
    }
    try {
      const { data, error } = await supabase
        .from('sale_vehicles')
        .select('*')
        .eq('status', 'disponivel');
      if (error) throw error;
      const ordered = (data || []).sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
      setSaleVehicles(ordered);
    } catch (error) {
      console.error('Erro ao carregar veículos da LP:', error);
      setSaleVehiclesError(`Não foi possível carregar os veículos: ${error.message || 'erro de conexão'}`);
      setSaleVehicles([]);
    } finally {
      setSaleVehiclesLoading(false);
    }
  }
  async function loadPublicProducts() {
    if (!isSupabaseConfigured) return;
    const { data, error } = await supabase.from('products').select('id,name,description,price_cents,image_url,stock_qty').eq('active', true).gt('stock_qty', 0).order('name');
    if (!error) setPublicProducts(data || []);
  }
  async function loadPublicServices() {
    if (!isSupabaseConfigured) return;
    const { data, error } = await supabase.from('services').select('*').eq('active', true).order('name');
    if (error) {
      setNotice(`Não foi possível atualizar os serviços: ${error.message}`);
      return;
    }
    setServices(data || []);
  }

  async function adminDeleteRecord(table, id) {
    const { error } = await supabase.rpc('lp_admin_delete_record', { p_table: table, p_id: String(id) });
    if (error) { setNotice(`Não foi possível excluir: ${error.message}`); return false; }
    setNotice('Registro excluído com sucesso.');
    await loadRecords(activeModule);
    return true;
  }

  async function loadRecords(table) {
    if (!session || !isSupabaseConfigured) return;
    setRecordsLoading(true);
    setNotice('');
    const actualTable = table === 'vehicles' ? 'customer_vehicles' : table;
    try {
      const request = supabase.from(actualTable).select('*').order('id', { ascending: false }).limit(100);
      const { data, error } = await Promise.race([
        request,
        new Promise((_, reject) => setTimeout(() => reject(new Error('A consulta demorou mais de 25 segundos. Verifique a conexão com o Supabase.')), 25000))
      ]);
      if (error) throw error;
      setRecords(data || []);
    } catch (error) {
      console.error(`Erro ao carregar ${actualTable}:`, error);
      setNotice(`Não foi possível carregar ${titles[table] || table}: ${error.message || 'erro de conexão'}`);
    } finally {
      setRecordsLoading(false);
    }
  }

  useEffect(() => {
    if (!session || activeModule === 'overview') return undefined;
    if (activeModule === 'services') {
      loadPublicServices();
      return undefined;
    }

    const actualTable = activeModule === 'vehicles' ? 'customer_vehicles' : activeModule;
    loadRecords(activeModule);
    const channel = supabase
      .channel(`admin-${actualTable}-live`)
      .on('postgres_changes', { event: '*', schema: 'public', table: actualTable }, () => loadRecords(activeModule))
      .subscribe();
    const refreshTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') loadRecords(activeModule);
    }, 15000);
    const refreshOnReturn = () => {
      if (document.visibilityState === 'visible') loadRecords(activeModule);
    };
    document.addEventListener('visibilitychange', refreshOnReturn);
    window.addEventListener('focus', refreshOnReturn);

    return () => {
      window.clearInterval(refreshTimer);
      document.removeEventListener('visibilitychange', refreshOnReturn);
      window.removeEventListener('focus', refreshOnReturn);
      supabase.removeChannel(channel);
    };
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
    let image_url = serviceForm.image_url || null;
    if (serviceImageFile) {
      const ext = (serviceImageFile.name.split('.').pop() || 'jpg').toLowerCase();
      const path = `services/${crypto.randomUUID()}.${ext}`;
      const { error: uploadError } = await supabase.storage.from('lp-media').upload(path, serviceImageFile, { upsert: false, contentType: serviceImageFile.type });
      if (uploadError) { setBusy(false); setNotice(`Falha ao enviar imagem: ${uploadError.message}`); return; }
      image_url = supabase.storage.from('lp-media').getPublicUrl(path).data.publicUrl;
    }
    const payload = { name: serviceForm.name.trim(), description: serviceForm.description.trim(), price_cents: Math.round(Number(serviceForm.price || 0) * 100), duration_min: Number(serviceForm.duration || 60), buffer_min: 0, sort_order: 0, active: serviceForm.active, image_url };
    const result = editingService
      ? await supabase.from('services').update(payload).eq('id', editingService)
      : await supabase.from('services').insert(payload);
    setBusy(false);
    if (result.error) { setNotice(result.error.message); return; }
    setNotice('Serviço salvo com sucesso.'); setEditingService(null);
    setServiceForm({ name: '', description: '', price: '', duration: '60', active: true, image_url: '' }); setServiceImageFile(null);
    await loadPublicServices();
  }
  function editService(item) {
    setEditingService(item.id);
    setServiceForm({ name: item.name || '', description: item.description || '', price: (Number(item.price_cents || 0) / 100).toFixed(2), duration: String(item.duration_min || 60), active: Boolean(item.active), image_url: item.image_url || '' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  async function deleteService(id) {
    if (id === null || id === undefined || String(id).trim() === '') {
      setNotice('Não foi possível identificar o serviço selecionado. Atualize a lista e tente novamente.');
      return;
    }
    // Preserve o ID original: Number(id) transforma IDs não numéricos em NaN/null.
    // O PostgreSQL faz a conversão para bigint quando o ID é numérico.
    if (!window.confirm('Deseja realmente excluir este serviço? Os itens de agendamento vinculados a ele também serão removidos.')) return;
    setBusy(true);
    setNotice('');
    const { error } = await supabase.rpc('lp_admin_delete_service', { p_service_id: id });
    setBusy(false);
    if (error) {
      setNotice(`Não foi possível excluir o serviço: ${error.message}`);
      return;
    }
    if (String(editingService) === String(id)) {
      setEditingService(null);
      setServiceForm({ name: '', description: '', price: '', duration: '60', active: true, image_url: '' });
      setServiceImageFile(null);
    }
    setNotice('Serviço excluído com sucesso.');
    await loadPublicServices();
  }
  async function submitAppointment(event) {
    event.preventDefault();
    if (!isSupabaseConfigured) { setNotice('O agendamento online ficará disponível assim que o Supabase estiver configurado.'); return; }
    const chosen = services.find(s => String(s.id) === String(appointmentForm.service_id));
    if (!chosen) { setNotice('Selecione um serviço.'); return; }
    const start = new Date(appointmentForm.start_at);
    const end = new Date(start.getTime() + Number(chosen.duration_min || 60) * 60000);
    setBusy(true);
    const { data: created, error } = await supabase.from('appointments').insert({
      code: `LP-${Date.now().toString().slice(-8)}`,
      customer_name: appointmentForm.customer_name, phone: appointmentForm.phone,
      vehicle: appointmentForm.vehicle, plate: appointmentForm.plate || null,
      start_at: start.toISOString(), end_at: end.toISOString(), status: 'pending', total_cents: chosen.price_cents || 0,
    }).select('id').single();
    if (!error && created?.id) {
      const { error: itemError } = await supabase.from('appointment_items').insert({
        appointment_id: created.id, service_id: Number(chosen.id), name_snapshot: chosen.name,
        price_cents: chosen.price_cents || 0, duration_min: chosen.duration_min || 60,
      });
      if (itemError) { await supabase.from('appointments').delete().eq('id', created.id); setBusy(false); setNotice(`Não foi possível vincular o serviço ao agendamento: ${itemError.message}`); return; }
    }
    setBusy(false);
    if (error) setNotice(error.message);
    else { setNotice('Solicitação enviada! Nossa equipe entrará em contato para confirmar.'); setAppointmentForm({ customer_name: '', phone: '', vehicle: '', plate: '', start_at: '', service_id: '' }); }
  }

  function addStoreProduct(product) {
    setStoreNotice('');
    setStoreCart(items => {
      const found = items.find(x => x.id === product.id);
      const nextQty = (found?.quantity || 0) + 1;
      if (nextQty > Number(product.stock_qty || 0)) { setStoreNotice(`Estoque disponível para ${product.name}: ${product.stock_qty}.`); return items; }
      return found ? items.map(x => x.id === product.id ? { ...x, quantity: nextQty } : x) : [...items, { id: product.id, name: product.name, price_cents: product.price_cents, quantity: 1 }];
    });
  }
  const storeTotalCents = storeCart.reduce((sum, item) => sum + item.price_cents * item.quantity, 0);
  async function submitStoreOrder(event) {
    event.preventDefault(); setStoreNotice(''); setStoreOrderMessage('');
    if (!storeCart.length) { setStoreNotice('Adicione pelo menos um produto ao carrinho.'); return; }
    if (!storeCustomer.name.trim() || storeCustomer.phone.replace(/\\D/g, '').length < 10) { setStoreNotice('Informe seu nome e um WhatsApp válido.'); return; }
    if (!isSupabaseConfigured) { setStoreNotice('A loja online precisa estar conectada ao banco de dados.'); return; }
    setStoreOrderBusy(true);
    const { data, error } = await supabase.rpc('lp_create_store_order', {
      p_customer_name: storeCustomer.name.trim(),
      p_phone: storeCustomer.phone.trim(),
      p_items: storeCart.map(({ id, quantity }) => ({ product_id: id, quantity }))
    });
    setStoreOrderBusy(false);
    if (error) { setStoreNotice(`Não foi possível criar o pedido: ${error.message}`); return; }
    const orderCode = typeof data === 'string' ? data : (data?.order_code || data?.code || String(data || ''));
    setStoreOrderMessage({ code: orderCode, total: storeTotalCents });
    setStoreCart([]);
    await loadPublicProducts();
    setStoreNotice('Pedido registrado! Faça o Pix usando o CNPJ abaixo. O pedido ficará aguardando a confirmação da equipe.');
  }

  if (screen === 'login') return <LoginScreen email={email} setEmail={setEmail} password={password} setPassword={setPassword} onSubmit={signIn} onBack={() => setScreen('site')} busy={busy} notice={notice} configured={isSupabaseConfigured} authReady={authReady} />;
  if (screen === 'admin' && session) return <AdminDashboard
    activeModule={activeModule} setActiveModule={setActiveModule} onBack={() => setScreen('site')} onSignOut={signOut}
    services={services} serviceForm={serviceForm} setServiceForm={setServiceForm} serviceImageFile={serviceImageFile} setServiceImageFile={setServiceImageFile} editingService={editingService}
    onSaveService={saveService} onEditService={editService} onDeleteService={deleteService} busy={busy}
    records={records} recordsLoading={recordsLoading} notice={notice} onRefresh={() => loadRecords(activeModule)} onDeleteRecord={adminDeleteRecord}
  />;

  return <main className="site-shell">
    <header className="site-header" id="inicio">
      <a className="logo-link" href="#inicio" aria-label="LP Lava Car Express - início"><img src="/logo.png" alt="LP Lava Car Express" /></a>
      <button className="mobile-menu-toggle" onClick={() => setMobileMenu(v => !v)} aria-label="Abrir menu" aria-expanded={mobileMenu}>{mobileMenu ? '✕' : '☰'}</button>
      <nav className={`site-nav ${mobileMenu ? 'is-open' : ''}`}>
        <a href="#inicio" onClick={() => setMobileMenu(false)}>Início</a><a href="#servicos" onClick={() => setMobileMenu(false)}>Serviços</a><a href="#veiculos-a-venda" onClick={() => setMobileMenu(false)}>Veículos à venda</a><a href="#agendar" onClick={() => setMobileMenu(false)}>Agendar</a><a href="#sobre" onClick={() => setMobileMenu(false)}>Sobre</a>
      </nav>
      <button className="header-cta" onClick={() => document.getElementById('agendar')?.scrollIntoView({ behavior: 'smooth' })}>Agendar serviço <span>↗</span></button>
    </header>

    <section className="hero-section">
      <div className="hero-inner"><p className="eyebrow">Cuidado automotivo desde 2020</p><h1>Seu carro merece<br /><span>esse cuidado.</span></h1>
        <p className="hero-copy">Seu veículo em boas mãos. Conheça nossos serviços de lavagem, estética e detalhamento automotivo.</p>
        <div className="hero-actions"><a className="button-primary" href="#agendar">Agendar agora <span>↗</span></a><a className="button-quiet" href="#servicos">Conhecer serviços</a></div>
        <div className="hero-proof"><span>✦ Atendimento cuidadoso</span><span>✦ Qualidade em cada detalhe</span></div>
      </div>
      <div className="hero-visual"><img src="/logo.png" alt="Logo LP Lava Car Express" /></div>
    </section>

    <section className="services-section" id="servicos"><div className="section-title"><div><p className="eyebrow">LP Lava Car Express</p><h2>Explore nossos cuidados</h2><p>Encontre o serviço ideal para o seu veículo.</p></div><label className="service-search"><span>⌕</span><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar serviço" /></label></div>
      <div className="category-row">{categories.map(c => <button key={c} className={selectedCategory === c ? 'active' : ''} onClick={() => setSelectedCategory(c)}>{c}</button>)}</div>
      <div className="service-grid">{visibleServices.map((item, index) => <article className="service-card" key={item.id}><div className={`service-art art-${index % 4}`}>{item.image_url ? <img src={item.image_url} alt={item.name} /> : <span>{['✧', '◈', '✦', '◇'][index % 4]}</span>}</div><div className="service-card-content"><div className="service-meta"><span>{item.category || 'Cuidado automotivo'}</span><span>{item.duration_min || 60} min</span></div><h3>{item.name}</h3><p>{item.description}</p><div className="service-bottom"><strong>{money(item.price_cents)}</strong><a className="service-booking-link" href="#agendar" onClick={() => setAppointmentForm(v => ({ ...v, service_id: String(item.id) }))}>Agendar este serviço ↗</a></div></div></article>)}</div>
      {!visibleServices.length && <p className="empty-state">Nenhum serviço encontrado.</p>}
    </section>

    <section className="services-section products-section" id="veiculos-a-venda">
      <div className="section-title"><div><p className="eyebrow">Estoque próprio</p><h2>Veículos da LP Lava Car à venda</h2><p>Confira os veículos disponíveis e negocie diretamente com nossa equipe.</p></div></div>
      {saleVehiclesLoading ? <p className="empty-state">Carregando veículos...</p> : saleVehiclesError ? <p className="empty-state">{saleVehiclesError}</p> : saleVehicles.length === 0 ? <p className="empty-state">Nenhum veículo disponível no momento.</p> : (
        <div className="vehicle-sale-grid">
          {saleVehicles.map(vehicle => {
            const photos = [...new Set([...(Array.isArray(vehicle.image_urls) ? vehicle.image_urls : []), vehicle.image_url].filter(Boolean))];
            const vehicleName = `${vehicle.brand} ${vehicle.model}`;
            const whatsappText = encodeURIComponent(`Olá! Tenho interesse no veículo ${vehicleName} anunciado pela LP Lava Car.`);
            return (
              <article className="service-card vehicle-sale-card" key={vehicle.id}>
                <button type="button" className="vehicle-main-photo" onClick={() => photos.length && setVehicleGallery({ title: vehicleName, photos, index: 0 })} aria-label={`Ver fotos de ${vehicleName}`}>
                  {photos.length ? <img src={photos[0]} alt={vehicleName} loading="lazy" /> : <span>🚘</span>}
                  {photos.length > 1 && <small className="vehicle-photo-count">+{photos.length - 1} fotos · Ver galeria</small>}
                </button>
                <div className="service-card-content">
                  <h3>{vehicleName}</h3>
                  <p>{vehicle.year} · {Number(vehicle.mileage || 0).toLocaleString('pt-BR')} km</p>
                  <strong>{money(vehicle.price_cents)}</strong>
                  <p>{[vehicle.transmission, vehicle.fuel, vehicle.color].filter(Boolean).join(' · ')}</p>
                  <a className="button-primary" href={`https://wa.me/5515997378341?text=${whatsappText}`} target="_blank" rel="noreferrer">Tenho interesse</a>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
    {vehicleGallery && <div className="vehicle-gallery-backdrop" role="dialog" aria-modal="true" aria-label={`Galeria ${vehicleGallery.title}`} onClick={()=>setVehicleGallery(null)}><div className="vehicle-gallery-dialog" onClick={e=>e.stopPropagation()}><div className="vehicle-gallery-header"><strong>{vehicleGallery.title}</strong><button type="button" onClick={()=>setVehicleGallery(null)} aria-label="Fechar galeria">✕</button></div><div className="vehicle-gallery-stage"><button type="button" className="gallery-arrow" aria-label="Foto anterior" disabled={vehicleGallery.photos.length<2} onClick={()=>setVehicleGallery(g=>({...g,index:(g.index-1+g.photos.length)%g.photos.length}))}>‹</button><img src={vehicleGallery.photos[vehicleGallery.index]} alt={`${vehicleGallery.title} — foto ${vehicleGallery.index+1}`} /><button type="button" className="gallery-arrow" aria-label="Próxima foto" disabled={vehicleGallery.photos.length<2} onClick={()=>setVehicleGallery(g=>({...g,index:(g.index+1)%g.photos.length}))}>›</button></div><div className="vehicle-gallery-footer"><span>Foto {vehicleGallery.index+1} de {vehicleGallery.photos.length}</span><div className="vehicle-gallery-thumbs">{vehicleGallery.photos.map((photo,i)=><button type="button" key={`${photo}-${i}`} className={i===vehicleGallery.index?'active':''} onClick={()=>setVehicleGallery(g=>({...g,index:i}))} aria-label={`Abrir foto ${i+1}`}><img src={photo} alt="" loading="lazy"/></button>)}</div></div></div></div>}
    {publicProducts.length > 0 && <section className="services-section products-section" id="produtos"><div className="section-title"><div><p className="eyebrow">Nossa loja</p><h2>Produtos disponíveis</h2><p>Escolha seus produtos e finalize o pedido para retirar no Lava Car.</p></div></div><div className="service-grid">{publicProducts.map(item => <article className="service-card" key={item.id}><div className="service-art">{item.image_url ? <img src={item.image_url} alt={item.name}/> : <span>◇</span>}</div><div className="service-card-content"><h3>{item.name}</h3><p>{item.description || ''}</p><div className="service-bottom"><strong>{money(item.price_cents)}</strong><button type="button" className="button-primary" onClick={() => addStoreProduct(item)}>Adicionar ao carrinho +</button></div></div></article>)}</div>
      <div className="store-checkout"><div className="store-cart"><h3>Seu carrinho</h3>{!storeCart.length?<p>Seu carrinho está vazio.</p>:<>{storeCart.map(item=><div className="store-cart-row" key={item.id}><span>{item.name} × {item.quantity}</span><strong>{money(item.price_cents*item.quantity)}</strong><button type="button" onClick={()=>setStoreCart(v=>v.filter(x=>x.id!==item.id))}>Remover</button></div>)}<p className="store-total">Total: {money(storeTotalCents)}</p></>}</div>
      <form className="booking-form store-order-form" onSubmit={submitStoreOrder}><div className="form-heading"><h3>Finalizar pedido</h3><p>Pagamento via Pix · Retirada no Lava Car Express</p></div><label>Nome completo *<input required value={storeCustomer.name} onChange={e=>setStoreCustomer(v=>({...v,name:e.target.value}))} placeholder="Seu nome"/></label><label>WhatsApp *<input required value={storeCustomer.phone} onChange={e=>setStoreCustomer(v=>({...v,phone:e.target.value}))} placeholder="(15) 99999-9999"/></label><div className="pix-instructions"><strong>Chave Pix — CNPJ</strong><p>44.830.852/0001-81</p><button type="button" className="button-secondary" onClick={()=>{navigator.clipboard?.writeText('44830852000181');setStoreNotice('CNPJ Pix copiado, se permitido pelo navegador.')}}>Copiar chave Pix</button><small>Após enviar o pedido, realize o Pix e aguarde a confirmação da equipe. A chave não confirma o pagamento automaticamente.</small></div><button className="button-primary form-submit" disabled={storeOrderBusy||!storeCart.length}>{storeOrderBusy?'Enviando pedido…':'Enviar pedido ↗'}</button>{storeNotice&&<p className="form-notice">{storeNotice}</p>}{storeOrderMessage&&<a className="button-primary" target="_blank" rel="noreferrer" href={`https://wa.me/5515997378341?text=${encodeURIComponent(`Olá! Fiz o pedido ${storeOrderMessage.code} na loja do Lava Car Express. Nome: ${storeCustomer.name}. Total: ${money(storeOrderMessage.total)}. Vou enviar o comprovante Pix.`)}`}>Avisar o Lava Car pelo WhatsApp</a>}</form></div></section>}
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

const adminTables = {
  appointments: { table: 'appointments', label: 'Agendamentos', fields: [
    ['customer_name','Nome do cliente','text',true],['phone','WhatsApp','text',true],['vehicle','Veículo','text',true],['plate','Placa','text',false],['start_at','Data e horário','datetime-local',true],['end_at','Término','datetime-local',true],['status','Status','select',true,['pending','confirmed','in_progress','completed','cancelled']],['total_cents','Total (centavos)','number',true]
  ], columns:['code','customer_name','phone','vehicle','plate','start_at','status','total_cents'], order:'start_at' },
  customers: { table:'customers', label:'Clientes', fields:[['full_name','Nome completo','text',true],['phone','WhatsApp','text',true],['email','E-mail','email',false]], columns:['id','full_name','phone','email','created_at'], order:'created_at' },
  vehicles: { table:'customer_vehicles', label:'Veículos dos clientes', fields:[['customer_id','ID do cliente','number',true],['vehicle','Veículo / modelo','text',true],['plate','Placa','text',false]], columns:['id','customer_id','vehicle','plate','created_at'], order:'created_at' },
  sale_vehicles: { table:'sale_vehicles', label:'Veículos da LP à venda', fields:[['brand','Marca','text',true],['model','Modelo / versão','text',true],['year','Ano','number',true],['mileage','Quilometragem','number',true],['price_cents','Preço de venda (R$)','number',true],['transmission','Câmbio','text',false],['fuel','Combustível','text',false],['color','Cor','text',false],['description','Descrição','textarea',false],['status','Status','select',true,['disponivel','reservado','vendido']]], columns:['id','brand','model','year','mileage','price_cents','transmission','fuel','color','status','image_url'], order:'created_at' },
  products: { table:'products', label:'Produtos e estoque', fields:[['name','Nome do produto','text',true],['description','Descrição','textarea',false],['sku','Código / SKU','text',false],['cost_cents','Custo (R$)','number',true],['price_cents','Preço de venda (R$)','number',true],['stock_qty','Estoque inicial','number',true],['min_stock_qty','Estoque mínimo','number',true],['active','Produto ativo','checkbox',false]], columns:['id','name','sku','cost_cents','price_cents','stock_qty','min_stock_qty','active'], order:'created_at' },
  expenses: { table:'expenses', label:'Despesas', fields:[['description','Descrição','text',true],['category','Categoria','text',true],['amount_cents','Valor (centavos)','number',true],['due_date','Vencimento','date',false],['payment_method','Forma de pagamento','text',false],['notes','Observações','textarea',false]], columns:['id','description','category','amount_cents','due_date','paid_at','payment_method','notes'], order:'created_at' }
};

function PaymentsPanel({ records, recordsLoading, onRefresh, onDeleteRecord }) {
  return <section className="dashboard-content"><div className="admin-section-card"><div className="card-heading"><div><h2>Histórico de pagamentos</h2><p>Consulta dos pagamentos já registrados. Novos recebimentos devem ser lançados pelo fluxo de venda para manter o saldo da venda consistente.</p></div><button className="button-secondary" onClick={onRefresh}>↻ Atualizar</button></div>
    {recordsLoading?<div className="loading-state">Carregando…</div>:!records.length?<div className="empty-admin"><h3>Nenhum pagamento registrado</h3></div>:<div className="responsive-table"><table><thead><tr>{['id','sale_id','amount_cents','method','status','received_at','notes'].map(k=><th key={k}>{k.replaceAll('_',' ')}</th>)}<th>Ações</th></tr></thead><tbody>{records.map(r=><tr key={r.id}><td>{r.id}</td><td>{r.sale_id}</td><td>{money(r.amount_cents)}</td><td>{({pix:'Pix',cash:'Dinheiro',credit:'Crédito',debit:'Débito',other:'Outro'})[r.method]||r.method}</td><td>{r.status}</td><td>{dateTime(r.received_at)}</td><td>{r.notes||'—'}</td><td><button className="delete-action" onClick={()=>{if(window.confirm('Excluir este pagamento?'))onDeleteRecord('payments',r.id);}}>Excluir</button></td></tr>)}</tbody></table></div>}
  </div></section>;
}

function SalesPanel({ services, records, recordsLoading, onRefresh, onDeleteRecord }) {
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [itemType, setItemType] = useState('product');
  const [itemId, setItemId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [customerId, setCustomerId] = useState('');
  const [discount, setDiscount] = useState('0');
  const [paid, setPaid] = useState('0');
  const [method, setMethod] = useState('pix');
  const [notes, setNotes] = useState('');
  const [cart, setCart] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    let alive = true;
    async function loadOptions() {
      const [p, c] = await Promise.all([
        supabase.from('products').select('id,name,price_cents,stock_qty').eq('active', true).order('name'),
        supabase.from('customers').select('id,full_name,phone').order('full_name')
      ]);
      if (!alive) return;
      if (p.error) setError(`Produtos: ${p.error.message}`); else setProducts(p.data || []);
      if (c.error) setError(`Clientes: ${c.error.message}`); else setCustomers(c.data || []);
    }
    loadOptions();
    return () => { alive = false; };
  }, []);

  const choices = itemType === 'product' ? products : services.filter(x => x.active);
  const selected = choices.find(x => String(x.id) === String(itemId));
  const totalCents = cart.reduce((sum, item) => sum + Math.round(item.quantity * item.price_cents), 0);
  const discountCents = Math.round(Number(discount || 0) * 100);
  const finalCents = Math.max(0, totalCents - discountCents);

  function addItem(e) {
    e.preventDefault(); setError('');
    const qty = Number(quantity);
    if (!selected || !Number.isFinite(qty) || qty <= 0) { setError('Selecione um item e informe uma quantidade válida.'); return; }
    if (itemType === 'product' && qty > Number(selected.stock_qty || 0)) { setError(`Estoque insuficiente. Disponível: ${selected.stock_qty}.`); return; }
    setCart(items => [...items, { type: itemType, id: Number(selected.id), name: selected.name, quantity: qty, price_cents: Number(selected.price_cents || 0) }]);
    setItemId(''); setQuantity('1');
  }

  async function createSale(e) {
    e.preventDefault(); setError(''); setSuccess('');
    if (!cart.length) { setError('Adicione pelo menos um produto ou serviço.'); return; }
    if (discountCents > totalCents) { setError('O desconto não pode ser maior que o subtotal.'); return; }
    const paidCents = Math.round(Number(paid || 0) * 100);
    if (paidCents > finalCents) { setError('O valor recebido não pode ser maior que o total.'); return; }
    setSaving(true);
    const { data, error: rpcError } = await supabase.rpc('lp_create_sale', {
      p_customer_id: customerId ? Number(customerId) : null,
      p_items: cart.map(({ type, id, quantity }) => ({ type, id, quantity })),
      p_discount_cents: discountCents,
      p_payment_method: paidCents > 0 ? method : null,
      p_paid_cents: paidCents,
      p_notes: notes.trim() || null
    });
    setSaving(false);
    if (rpcError) { setError(`Não foi possível registrar a venda: ${rpcError.message}`); return; }
    setSuccess(`Venda registrada com sucesso. Código interno: ${data}. O estoque dos produtos foi atualizado pelo banco.`);
    setCart([]); setDiscount('0'); setPaid('0'); setNotes(''); setCustomerId('');
    const { data: refreshed } = await supabase.from('products').select('id,name,price_cents,stock_qty').eq('active', true).order('name');
    if (refreshed) setProducts(refreshed);
    onRefresh();
  }

  return <section className="dashboard-content">
    <div className="admin-section-card">
      <div className="card-heading"><div><h2>Registrar venda</h2><p>Use produtos para revenda e serviços cadastrados. A baixa do estoque é feita pela função segura do banco.</p></div></div>
      <form className="admin-form-grid" onSubmit={addItem}>
        <label>Tipo de item<select value={itemType} onChange={e=>{setItemType(e.target.value);setItemId('');}}><option value="product">Produto para revenda</option><option value="service">Serviço</option></select></label>
        <label>Item<select required value={itemId} onChange={e=>setItemId(e.target.value)}><option value="">Selecione</option>{choices.map(x=><option key={x.id} value={x.id}>{x.name} — {money(x.price_cents)}{itemType==='product'?` (estoque: ${x.stock_qty})`:''}</option>)}</select></label>
        <label>Quantidade<input type="number" min="0.001" step="0.001" required value={quantity} onChange={e=>setQuantity(e.target.value)}/></label>
        <div className="form-buttons"><button className="button-primary" type="submit">Adicionar item</button></div>
      </form>
      {cart.length>0&&<div className="responsive-table"><table><thead><tr><th>Item</th><th>Tipo</th><th>Qtd.</th><th>Preço</th><th>Total</th><th></th></tr></thead><tbody>{cart.map((x,i)=><tr key={`${x.type}-${x.id}-${i}`}><td>{x.name}</td><td>{x.type==='product'?'Produto':'Serviço'}</td><td>{x.quantity}</td><td>{money(x.price_cents)}</td><td>{money(x.price_cents*x.quantity)}</td><td><button className="delete-action" type="button" onClick={()=>setCart(v=>v.filter((_,idx)=>idx!==i))}>Remover</button></td></tr>)}</tbody></table></div>}
      <form className="admin-form-grid" onSubmit={createSale}>
        <label>Cliente (opcional)<select value={customerId} onChange={e=>setCustomerId(e.target.value)}><option value="">Venda sem cliente vinculado</option>{customers.map(c=><option key={c.id} value={c.id}>{c.full_name} — {c.phone || 'sem telefone'}</option>)}</select></label>
        <label>Desconto (R$)<input type="number" min="0" step="0.01" value={discount} onChange={e=>setDiscount(e.target.value)}/></label>
        <label>Valor recebido agora (R$)<input type="number" min="0" step="0.01" value={paid} onChange={e=>setPaid(e.target.value)}/></label>
        <label>Forma de pagamento<select value={method} onChange={e=>setMethod(e.target.value)}><option value="pix">Pix</option><option value="cash">Dinheiro</option><option value="debit">Cartão de débito</option><option value="credit">Cartão de crédito</option><option value="other">Outro</option></select></label>
        <label className="wide-field">Observações<textarea rows="2" value={notes} onChange={e=>setNotes(e.target.value)}/></label>
        <div className="wide-field"><p><strong>Subtotal:</strong> {money(totalCents)} · <strong>Desconto:</strong> {money(discountCents)} · <strong>Total:</strong> {money(finalCents)}</p><button className="button-primary" disabled={saving||cart.length===0}>{saving?'Registrando…':'Finalizar venda'}</button></div>
      </form>
      {error&&<div className="dashboard-alert">{error}</div>}{success&&<div className="dashboard-alert">{success}</div>}
    </div>
    <div className="admin-section-card"><div className="card-heading"><div><h2>Vendas recentes</h2><p>Registros existentes na tabela sales.</p></div><button className="button-secondary" onClick={onRefresh}>↻ Atualizar</button></div>
      {recordsLoading?<div className="loading-state">Carregando…</div>:!records.length?<div className="empty-admin"><h3>Nenhuma venda registrada</h3></div>:<div className="responsive-table"><table><thead><tr>{['sale_number','customer_name_snapshot','subtotal_cents','discount_cents','total_cents','paid_cents','status','created_at'].map(k=><th key={k}>{k.replaceAll('_',' ')}</th>)}<th>Ações</th></tr></thead><tbody>{records.map(r=><tr key={r.id}><td>{r.sale_number}</td><td>{r.customer_name_snapshot||'Cliente não informado'}</td><td>{money(r.subtotal_cents)}</td><td>{money(r.discount_cents)}</td><td>{money(r.total_cents)}</td><td>{money(r.paid_cents)}</td><td>{r.status}</td><td>{dateTime(r.created_at)}</td><td><button className="delete-action" onClick={()=>{if(window.confirm('Excluir esta venda e seus itens/pagamentos?'))onDeleteRecord('sales',r.id);}}>Excluir</button></td></tr>)}</tbody></table></div>}
    </div>
  </section>;
}

function StoreOrdersPanel({ records, recordsLoading, onRefresh, onDeleteRecord }) {
  const [busyId, setBusyId] = useState(null);
  const [message, setMessage] = useState('');
  async function confirmPayment(id) {
    if (!window.confirm('Confirmar o recebimento do Pix? Isso atualizará o estoque dos produtos deste pedido.')) return;
    setBusyId(id); setMessage('');
    const { error } = await supabase.rpc('lp_confirm_store_order', { p_order_id: id });
    setBusyId(null);
    if (error) setMessage(`Não foi possível confirmar: ${error.message}`);
    else { setMessage('Pagamento confirmado e estoque atualizado.'); onRefresh(); }
  }
  return <section className="dashboard-content"><div className="admin-section-card"><div className="card-heading"><div><h2>Pedidos da loja online</h2><p>Confirme o Pix somente depois de verificar o recebimento na conta do Lava Car.</p></div><button className="button-secondary" onClick={onRefresh}>↻ Atualizar</button></div>
    {message&&<div className="dashboard-alert">{message}</div>}
    {recordsLoading?<div className="loading-state">Carregando…</div>:!records.length?<div className="empty-admin"><h3>Nenhum pedido recebido</h3></div>:<div className="responsive-table"><table><thead><tr>{['Código','Cliente','WhatsApp','Total','Status','Criado em','Ação'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{records.map(r=><tr key={r.id}><td>{r.order_code||r.id}</td><td>{r.customer_name}</td><td>{r.phone}</td><td>{money(r.total_cents)}</td><td>{r.status}</td><td>{dateTime(r.created_at)}</td><td><div className="actions-cell">{r.status==='pending'&&<button className="button-primary" disabled={busyId===r.id} onClick={()=>confirmPayment(r.id)}>{busyId===r.id?'Confirmando…':'Confirmar Pix'}</button>}<button className="delete-action" onClick={()=>{if(window.confirm('Excluir este pedido permanentemente?'))onDeleteRecord('store_orders',r.id);}}>Excluir</button></div></td></tr>)}</tbody></table></div>}
  </div></section>;
}

function AdminDashboard({ activeModule, setActiveModule, onBack, onSignOut, services, serviceForm, setServiceForm, serviceImageFile, setServiceImageFile, editingService, onSaveService, onEditService, onDeleteService, busy, records, recordsLoading, notice, onRefresh, onDeleteRecord }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [form, setForm] = useState({active:true,stock_qty:'0'});
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [localError, setLocalError] = useState('');
  const [productImageFiles, setProductImageFiles] = useState([]);
  const [saveStep, setSaveStep] = useState('');
  const activeLabel = titles[activeModule] || 'Painel';
  const cfg = adminTables[activeModule];
  function navigate(id) { setActiveModule(id); setSidebarOpen(false); setForm(id==='products'?{active:true,stock_qty:'0'}:{}); setEditingId(null); setLocalError(''); }
  function startEdit(row) { setEditingId(row.id); const next={}; cfg.fields.forEach(([key,,type])=>{let v=row[key]; if(type==='datetime-local' && v) v=new Date(v).toISOString().slice(0,16); if(type==='checkbox') v=Boolean(v); if((activeModule==='products'&&(key==='cost_cents'||key==='price_cents'))||(activeModule==='sale_vehicles'&&key==='price_cents'))v=(Number(v||0)/100).toFixed(2); next[key]=v ?? '';}); setForm(next); window.scrollTo({top:0,behavior:'smooth'}); }
  function resetForm(){setForm(activeModule==='products'?{active:true,stock_qty:'0'}:{});setEditingId(null);setLocalError('');}
  async function saveRecord(e) {
    e.preventDefault();
    if (!cfg || saving) return;

    setSaving(true);
    setLocalError('');
    const wait = (promise, ms, message) => Promise.race([
      promise,
      new Promise((_, reject) => setTimeout(() => reject(new Error(message)), ms))
    ]);

    try {
      const payload = {};
      cfg.fields.forEach(([key,,type]) => {
        let value = form[key];
        if (value === '' || value === undefined) {
          if (type === 'checkbox') payload[key] = false;
          return;
        }
        if (type === 'number') value = Number(value);
        if ((activeModule === 'products' && (key === 'cost_cents' || key === 'price_cents')) ||
            (activeModule === 'sale_vehicles' && key === 'price_cents')) value = Math.round(value * 100);
        if (type === 'datetime-local') value = new Date(value).toISOString();
        payload[key] = value;
      });

      if ((activeModule === 'products' || activeModule === 'sale_vehicles') && productImageFiles.length) {
        const urls = [];
        for (let index = 0; index < productImageFiles.length; index += 1) {
          const original = productImageFiles[index];
          setSaveStep(`Preparando foto ${index + 1} de ${productImageFiles.length}...`);
          const prepared = await wait(
            optimizeVehiclePhoto(original),
            20000,
            `A preparação da foto ${index + 1} demorou demais. Tente uma imagem menor.`
          );
          setSaveStep(`Enviando foto ${index + 1} de ${productImageFiles.length}...`);
          const ext = prepared.type === 'image/webp' ? 'webp' : ((prepared.name.split('.').pop() || 'jpg').toLowerCase());
          const storagePath = `${activeModule}/${crypto.randomUUID()}.${ext}`;
          const uploadResponse = await wait(
            supabase.storage.from('lp-media').upload(storagePath, prepared, {
              upsert: false,
              contentType: prepared.type || 'image/jpeg'
            }),
            45000,
            `O envio da foto ${index + 1} demorou mais de 45 segundos.`
          );
          if (uploadResponse.error) {
            throw new Error(`Falha ao enviar "${original.name}": ${uploadResponse.error.message}`);
          }
          const publicUrl = supabase.storage.from('lp-media').getPublicUrl(storagePath)?.data?.publicUrl;
          if (!publicUrl) throw new Error(`Não foi possível obter o endereço da foto ${index + 1}.`);
          urls.push(publicUrl);
        }
        if (activeModule === 'sale_vehicles') {
          payload.image_urls = urls;
          payload.image_url = urls[0] || null;
        } else {
          payload.image_url = urls[0] || null;
        }
      }

      setSaveStep(editingId ? 'Atualizando dados do veículo...' : 'Gravando cadastro...');
      const request = editingId
        ? supabase.from(cfg.table).update(payload).eq('id', editingId).select('id').maybeSingle()
        : supabase.from(cfg.table).insert(payload).select('id').maybeSingle();
      const result = await wait(
        request,
        25000,
        'O Supabase não respondeu à gravação em 25 segundos. Verifique a conexão e tente novamente.'
      );
      if (result.error) throw new Error(`O banco recusou a gravação: ${result.error.message}`);
      if (!result.data?.id) {
        throw new Error('O banco não confirmou a alteração. O usuário pode não ter permissão para editar este registro.');
      }

      setProductImageFiles([]);
      setSaveStep('');
      setSaving(false);
      setLocalError('Registro salvo com sucesso.');
      resetForm();
      // Atualiza a tabela sem deixar o botão de salvar preso aguardando a consulta.
      Promise.resolve(onRefresh?.()).catch(error => {
        console.error('Registro salvo, mas a lista não atualizou:', error);
        setLocalError('Registro salvo, mas não foi possível atualizar a lista. Clique em Atualizar.');
      });
    } catch (error) {
      console.error('Erro ao salvar registro:', error);
      setLocalError(error?.message || 'Não foi possível salvar. Tente novamente.');
    } finally {
      setSaving(false);
      setSaveStep('');
    }
  }
  async function removeRecord(id){if(!window.confirm('Confirma a exclusão deste registro?'))return;const {error}=await supabase.from(cfg.table).delete().eq('id',id);if(error)setLocalError(error.message);else onRefresh();}
  const columns=cfg?.columns || [];
  return <main className="dashboard-shell">
    <aside className={`dashboard-sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}><div className="dashboard-brand"><img src="/logo.png" alt="LP Lava Car"/><span>PAINEL DE CONTROLE</span></div><nav>{modules.map(m=><button key={m.id} className={activeModule===m.id?'selected':''} onClick={()=>navigate(m.id)}><span className="nav-icon">{m.icon}</span>{m.label}</button>)}</nav><div className="sidebar-bottom"><button onClick={onBack}>↗ Ver site</button><button onClick={onSignOut}>⇥ Sair da conta</button></div></aside>
    <div className="dashboard-main"><header className="dashboard-topbar"><button className="sidebar-toggle" onClick={()=>setSidebarOpen(v=>!v)}>☰</button><div><p className="eyebrow">LP Lava Car Express</p><h1>{activeLabel}</h1></div><button className="topbar-site" onClick={onBack}>Ver site ↗</button><button className="topbar-logout" onClick={onSignOut} title="Encerrar sessão">⇥ Sair do admin</button></header>
      {notice&&<div className="dashboard-alert">{notice}</div>}{localError&&<div className="dashboard-alert">{localError}</div>}
      {activeModule==='overview'&&<section className="dashboard-content"><div className="welcome-panel"><div><p className="eyebrow">Bem-vindo de volta</p><h2>Seu negócio, em um só lugar.</h2><p>Gerencie clientes, veículos, serviços e a operação do Lava Car.</p></div><span className="welcome-symbol">✦</span></div><div className="metric-grid"><article><span>Serviços disponíveis</span><strong>{services.length}</strong><small>Catálogo atual</small></article><article><span>Módulos de gestão</span><strong>{modules.length - 1}</strong><small>Operação administrativa</small></article><article><span>Integração</span><strong className="metric-status">{isSupabaseConfigured?'Conectada':'Pendente'}</strong><small>Banco de dados Supabase</small></article></div><div className="quick-panel"><h3>Acesso rápido</h3><p>Escolha uma área para administrar.</p><div className="quick-grid">{modules.filter(m=>m.id!=='overview').map(m=><button key={m.id} onClick={()=>navigate(m.id)}><span>{m.icon}</span>{m.label}<b>→</b></button>)}</div></div><div className="admin-section-card reset-data-card"><div className="card-heading"><div><h2>Preparar ambiente do zero</h2><p>Apaga os dados operacionais: clientes, veículos, agendamentos, vendas, pagamentos, pedidos, produtos, serviços e despesas. Mantém sua conta de administrador e as configurações.</p></div></div><button className="delete-action" onClick={async()=>{const confirmation=window.prompt('Esta ação é irreversível. Digite LIMPAR TUDO para apagar os dados operacionais.');if(confirmation!=='LIMPAR TUDO')return;const {error}=await supabase.rpc('lp_admin_reset_business_data');if(error){window.alert(`Falha ao limpar: ${error.message}`);}else{window.alert('Dados operacionais removidos. O acesso administrativo e as configurações foram preservados.');setActiveModule('overview');}}}>Limpar dados e começar do zero</button></div></section>}
      {activeModule==='services'&&<section className="dashboard-content"><div className="admin-section-card"><div className="card-heading"><div><h2>{editingService?'Editar serviço':'Cadastrar serviço'}</h2><p>Os serviços ativos aparecem no site público.</p></div></div><form className="admin-form-grid" onSubmit={onSaveService}><label>Nome do serviço<input required value={serviceForm.name} onChange={e=>setServiceForm(v=>({...v,name:e.target.value}))}/></label><label>Preço (R$)<input type="number" min="0" step="0.01" value={serviceForm.price} onChange={e=>setServiceForm(v=>({...v,price:e.target.value}))}/></label><label>Duração (minutos)<input type="number" min="1" value={serviceForm.duration} onChange={e=>setServiceForm(v=>({...v,duration:e.target.value}))}/></label><label className="wide-field">Descrição<textarea rows="3" value={serviceForm.description} onChange={e=>setServiceForm(v=>({...v,description:e.target.value}))}/></label><label className="wide-field">Foto do serviço<input type="file" accept="image/*" onChange={e=>setServiceImageFile(e.target.files?.[0] || null)}/>{serviceForm.image_url && !serviceImageFile && <img className="admin-image-preview" src={serviceForm.image_url} alt="Foto atual do serviço"/>}{serviceImageFile && <small>Imagem selecionada: {serviceImageFile.name}</small>}</label><label className="checkbox-field"><input type="checkbox" checked={serviceForm.active} onChange={e=>setServiceForm(v=>({...v,active:e.target.checked}))}/> Serviço ativo</label><div className="form-buttons"><button className="button-primary" disabled={busy}>Salvar serviço</button></div></form></div><div className="admin-section-card"><div className="card-heading"><h2>Serviços cadastrados ({services.length})</h2><button className="button-secondary" onClick={onRefresh}>↻ Atualizar</button></div><div className="responsive-table"><table><thead><tr><th>Serviço</th><th>Preço</th><th>Duração</th><th>Status</th><th>Ações</th></tr></thead><tbody>{services.map(s=><tr key={s.id}><td>{s.name}<small>{s.description}</small></td><td>{money(s.price_cents)}</td><td>{s.duration_min} min</td><td>{s.active?'Ativo':'Inativo'}</td><td className="actions-cell"><button onClick={()=>onEditService(s)}>Editar</button><button className="delete-action" onClick={()=>onDeleteService(s.id)}>Excluir</button></td></tr>)}</tbody></table></div></div></section>}
      {activeModule==='sales'&&<SalesPanel services={services} records={records} recordsLoading={recordsLoading} onRefresh={onRefresh} onDeleteRecord={onDeleteRecord}/> }
      {activeModule==='payments'&&<PaymentsPanel records={records} recordsLoading={recordsLoading} onRefresh={onRefresh} onDeleteRecord={onDeleteRecord}/>}
      {activeModule==='store_orders'&&<StoreOrdersPanel records={records} recordsLoading={recordsLoading} onRefresh={onRefresh} onDeleteRecord={onDeleteRecord}/>}
      {cfg&&<section className="dashboard-content"><div className="admin-section-card"><div className="card-heading"><div><h2>{editingId?'Editar':'Cadastrar'} — {cfg.label}</h2><p>Preencha os campos e salve no banco de dados.</p></div><button className="button-secondary" onClick={onRefresh}>↻ Atualizar</button></div><form className="admin-form-grid" onSubmit={saveRecord}>{cfg.fields.map(([key,label,type,required,options])=><label key={key} className={type==='textarea'?'wide-field':''}>{label}{type==='select'?<select required={required} value={form[key]??''} onChange={e=>setForm(v=>({...v,[key]:e.target.value}))}><option value="">Selecione</option>{options.map(o=>Array.isArray(o)?<option key={o[0]} value={o[0]}>{o[1]}</option>:<option key={o} value={o}>{o}</option>)}</select>:type==='textarea'?<textarea rows="3" value={form[key]??''} onChange={e=>setForm(v=>({...v,[key]:e.target.value}))}/>:<input type={type==='checkbox'?'checkbox':type} required={required} min={type==='number'?0:undefined} checked={type==='checkbox'?Boolean(form[key]):undefined} value={type==='checkbox'?undefined:form[key]??''} onChange={e=>setForm(v=>({...v,[key]:type==='checkbox'?e.target.checked:e.target.value}))}/>}</label>)}{(activeModule==='products'||activeModule==='sale_vehicles')&&<label className="wide-field">Foto do veículo/produto<input type="file" accept="image/*" multiple onChange={e=>setProductImageFiles(Array.from(e.target.files||[]))}/>{form.image_url&&<img className="admin-image-preview" src={form.image_url} alt="Foto atual do produto"/>}{productImageFiles.length>0&&<small>{productImageFiles.length} foto(s) selecionada(s)</small>}</label>}<div className="form-buttons"><button className="button-primary" disabled={saving}>{saving?(saveStep || 'Salvando…'):'Salvar registro'}</button>{editingId&&<button type="button" className="button-secondary" onClick={resetForm}>Cancelar edição</button>}</div></form></div><div className="admin-section-card"><div className="card-heading"><div><h2>{cfg.label} cadastrados</h2><p>{records.length} registros carregados nesta consulta</p></div></div>{recordsLoading?<div className="loading-state">Carregando…</div>:!records.length?<div className="empty-admin"><span>▤</span><h3>Nenhum registro para exibir</h3><p>Cadastre o primeiro registro usando o formulário acima.</p></div>:<div className="responsive-table"><table><thead><tr>{columns.map(k=><th key={k}>{k.replaceAll('_',' ')}</th>)}<th>Ações</th></tr></thead><tbody>{records.map(row=><tr key={row.id}>{columns.map(k=><td key={k}>{k==='price_cents'?money(row[k]):k==='image_url'&&row[k]?<img className="admin-table-thumb" src={row[k]} alt="Foto do produto"/>:row[k]===null||row[k]===undefined?'—':typeof row[k]==='boolean'?(row[k]?'Sim':'Não'):String(row[k])}</td>)}<td className="actions-cell"><button onClick={()=>startEdit(row)}>Editar</button><button className="delete-action" onClick={()=>removeRecord(row.id)}>Excluir</button></td></tr>)}</tbody></table></div>}</div></section>}
      <footer className="dashboard-footer">LP Lava Car Express · Painel administrativo</footer>
    </div><nav className="dashboard-mobile-nav">{modules.slice(0,5).map(m=><button key={m.id} className={activeModule===m.id?'selected':''} onClick={()=>navigate(m.id)}><span>{m.icon}</span><small>{m.label==='Visão geral'?'Início':m.label}</small></button>)}<button onClick={()=>setSidebarOpen(v=>!v)}><span>•••</span><small>Mais</small></button></nav>
  </main>;
}

export default App;