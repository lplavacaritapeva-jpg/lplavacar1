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