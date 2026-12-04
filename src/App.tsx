import React, { useState, useEffect, useMemo } from 'react';
import { supabase } from './supabase';
import { 
  ShoppingBag, Search, Plus, Minus, Trash2, 
  MessageCircle, Settings, X, Check, ArrowRight, ShieldCheck, Sparkles, Image as ImageIcon,
  UserPlus, Store, AlertCircle, Lock, Calendar, CheckCircle2, Ban, Download
} from 'lucide-react';

const MASTER_PASSWORD = 'hub123';

interface StoreData {
  id: string;
  name: string;
  slug: string;
  whatsapp: string;
  primary_color: string;
  accent_color?: string;
  status?: string;
  plano_vencimento?: string;
  created_at?: string;
}

interface ProductItem {
  id: string;
  name: string;
  price: number;
  stock_quantity: number;
  image_url?: string;
  custom_price?: number;
  is_active?: boolean;
  category?: string;
  size?: string;
}

interface CartItem {
  product: ProductItem;
  quantity: number;
  unitPrice: number;
}

export default function App() {
  const searchParams = new URLSearchParams(window.location.search);
  const pathname = window.location.pathname.replace(/^\/+|\/+$/g, '');

  const isHome = pathname === '' && !searchParams.get('loja');
  const isAdminParam = pathname === 'admin' || searchParams.get('admin') === 'true';
  const isRegisterParam = pathname === 'cadastro' || searchParams.get('cadastro') === 'true';

  const storeSlug = !isHome && !isAdminParam && !isRegisterParam
    ? pathname || searchParams.get('loja') || ''
    : '';

  const [store, setStore] = useState<StoreData | null>(null);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'todos' | 'disponiveis'>('todos');
  
  // Filtros
  const [selectedCategory, setSelectedCategory] = useState<string>('todos');
  const [selectedSize, setSelectedSize] = useState<string>('todos');

  const [showCart, setShowCart] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  const [showRegister, setShowRegister] = useState(false);
  const [loading, setLoading] = useState(!isHome && !isAdminParam);
  const [storeNotFound, setStoreNotFound] = useState(false);

  const [customerName, setCustomerName] = useState('');

  const [editPriceList, setEditPriceList] = useState<{ [productId: string]: number }>({});
  const [editActiveList, setEditActiveList] = useState<{ [productId: string]: boolean }>({});
  const [savingAdmin, setSavingAdmin] = useState(false);

  const [regName, setRegName] = useState('');
  const [regSlug, setRegSlug] = useState('');
  const [regWhats, setRegWhats] = useState('');
  const [regColor, setRegColor] = useState('#0b1329');
  const [savingReg, setSavingReg] = useState(false);
  const [regSuccess, setRegSuccess] = useState(false);

  const [adminAuth, setAdminAuth] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [allStores, setAllStores] = useState<StoreData[]>([]);
  const [loadingStores, setLoadingStores] = useState(false);

  useEffect(() => {
    if (isRegisterParam) setShowRegister(true);
    if (!isHome && !isAdminParam && storeSlug) {
      loadStoreData();
    } else {
      setLoading(false);
    }
  }, [storeSlug, isHome, isAdminParam, isRegisterParam]);

  const loadStoreData = async () => {
    setLoading(true);
    setStoreNotFound(false);
    try {
      const { data: storeData } = await supabase
        .from('stores')
        .select('*')
        .eq('slug', storeSlug)
        .maybeSingle();

      if (!storeData) {
        setStoreNotFound(true);
        setLoading(false);
        return;
      }

      setStore(storeData);

      const { data: baseProducts } = await supabase
        .from('products')
        .select('*')
        .order('name');

      let customMap = new Map();
      if (storeData?.id) {
        const { data: customData } = await supabase
          .from('store_products')
          .select('*')
          .eq('store_id', storeData.id);

        if (customData) {
          customMap = new Map(customData.map(cp => [cp.product_id, cp]));
        }
      }

      const initialPrices: { [key: string]: number } = {};
      const initialActives: { [key: string]: boolean } = {};

      const list: ProductItem[] = (baseProducts || []).map(p => {
        const custom = customMap.get(p.id);
        const finalPrice = custom?.custom_price !== undefined ? Number(custom.custom_price) : Number(p.price);
        const active = custom?.is_active !== undefined ? custom.is_active : true;

        initialPrices[p.id] = finalPrice;
        initialActives[p.id] = active;

        return { ...p, custom_price: finalPrice, is_active: active };
      });

      setProducts(list);
      setEditPriceList(initialPrices);
      setEditActiveList(initialActives);
    } catch (e) {
      console.error(e);
      setStoreNotFound(true);
    } finally {
      setLoading(false);
    }
  };

  const loadAllStores = async () => {
    setLoadingStores(true);
    try {
      const { data } = await supabase
        .from('stores')
        .select('*')
        .order('created_at', { ascending: false });

      if (data) setAllStores(data);
    } catch (e: any) {
      alert('Erro ao carregar lojas: ' + e.message);
    } finally {
      setLoadingStores(false);
    }
  };

  const handleAdminLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordInput === MASTER_PASSWORD) {
      setAdminAuth(true);
      loadAllStores();
    } else {
      alert('Senha incorreta!');
      setPasswordInput('');
    }
  };

  const handleUpdateStoreStatus = async (storeId: string, newStatus: string) => {
    try {
      const { error } = await supabase
        .from('stores')
        .update({ status: newStatus })
        .eq('id', storeId);

      if (error) throw error;
      setAllStores(prev => prev.map(s => s.id === storeId ? { ...s, status: newStatus } : s));
    } catch (e: any) {
      alert('Erro ao atualizar status: ' + e.message);
    }
  };

  const handleRenewPlan = async (storeId: string) => {
    try {
      const nextDate = new Date();
      nextDate.setDate(nextDate.getDate() + 30);
      const isoDate = nextDate.toISOString().split('T')[0];

      const { error } = await supabase
        .from('stores')
        .update({ plano_vencimento: isoDate, status: 'ativa' })
        .eq('id', storeId);

      if (error) throw error;
      setAllStores(prev => prev.map(s => s.id === storeId ? { ...s, plano_vencimento: isoDate, status: 'ativa' } : s));
      alert('Mensalidade renovada por mais 30 dias!');
    } catch (e: any) {
      alert('Erro ao renovar: ' + e.message);
    }
  };

  const handleDownloadImage = async (imageUrl: string, productName: string) => {
    try {
      const response = await fetch(imageUrl);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${productName.toLowerCase().replace(/[^a-z0-9]/g, '-')}.jpg`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch {
      window.open(imageUrl, '_blank');
    }
  };

  const getPrice = (p: ProductItem) => p.custom_price ?? Number(p.price);

  const addToCart = (product: ProductItem) => {
    if (product.stock_quantity <= 0) return;

    setCart(prev => {
      const existing = prev.find(i => i.product.id === product.id);
      if (existing) {
        if (existing.quantity >= product.stock_quantity) {
          alert('Quantidade máxima disponível em estoque atingida!');
          return prev;
        }
        return prev.map(i =>
          i.product.id === product.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { product, quantity: 1, unitPrice: getPrice(product) }];
    });
  };

  const updateCartQtd = (productId: string, delta: number) => {
    setCart(prev =>
      prev
        .map(i => {
          if (i.product.id === productId) {
            const next = i.quantity + delta;
            if (next > i.product.stock_quantity) return i;
            return next > 0 ? { ...i, quantity: next } : null;
          }
          return i;
        })
        .filter(Boolean) as CartItem[]
    );
  };

  const itemsTotal = cart.reduce((acc, i) => acc + i.unitPrice * i.quantity, 0);

  const handleSendWhatsApp = () => {
    if (!store || cart.length === 0) return;

    let msg = `🛍️ *NOVO PEDIDO - ${store.name.toUpperCase()}*\n`;
    msg += `━━━━━━━━━━━━━━━━━━━━━\n\n`;
    msg += `*ITENS DO PEDIDO:*\n`;
    cart.forEach(i => {
      msg += `▫️ ${i.quantity}x ${i.product.name}\n   (R$ ${i.unitPrice.toFixed(2)} un) → *R$ ${(i.unitPrice * i.quantity).toFixed(2)}*\n`;
    });

    msg += `\n━━━━━━━━━━━━━━━━━━━━━\n`;
    msg += `*TOTAL DO PEDIDO:* *R$ ${itemsTotal.toFixed(2)}*\n`;
    msg += `━━━━━━━━━━━━━━━━━━━━━\n\n`;

    msg += `👤 *Cliente:* ${customerName.trim() || 'Não informado'}\n\n`;
    msg += `Olá! Gostaria de fechar esse pedido. Como combinamos a entrega/retirada?`;

    const cleanWhats = store.whatsapp.replace(/\D/g, '');
    window.open(`https://wa.me/55${cleanWhats}?text=${encodeURIComponent(msg)}`, '_blank');
  };

  const handleSaveAdmin = async () => {
    if (!store) return;
    setSavingAdmin(true);
    try {
      for (const p of products) {
        const price = editPriceList[p.id] ?? Number(p.price);
        const active = editActiveList[p.id] ?? true;

        await supabase.from('store_products').upsert({
          store_id: store.id,
          product_id: p.id,
          custom_price: price,
          is_active: active,
        }, { onConflict: 'store_id,product_id' });
      }

      alert('Preços e produtos da loja atualizados com sucesso!');
      setShowAdmin(false);
      loadStoreData();
    } catch (e: any) {
      alert('Erro ao salvar: ' + e.message);
    } finally {
      setSavingAdmin(false);
    }
  };

  const handleRegisterStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regName.trim() || !regSlug.trim() || !regWhats.trim()) {
      alert('Preencha todos os campos obrigatórios!');
      return;
    }

    const cleanSlug = regSlug.toLowerCase().trim().replace(/[^a-z0-9-]/g, '-');
    const cleanWhats = regWhats.replace(/\D/g, '');

    setSavingReg(true);
    try {
      const { data: existing } = await supabase
        .from('stores')
        .select('id')
        .eq('slug', cleanSlug)
        .maybeSingle();

      if (existing) {
        alert('Este link (slug) já está em uso. Escolha outro nome!');
        setSavingReg(false);
        return;
      }

      const { error } = await supabase.from('stores').insert({
        name: regName.trim(),
        slug: cleanSlug,
        whatsapp: cleanWhats,
        primary_color: regColor,
        status: 'pendente',
      });

      if (error) throw error;
      setRegSuccess(true);
    } catch (err: any) {
      alert('Erro ao cadastrar: ' + err.message);
    } finally {
      setSavingReg(false);
    }
  };

  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    products.forEach(p => {
      if (p.category?.trim()) set.add(p.category.trim());
    });
    return Array.from(set).sort();
  }, [products]);

  const availableSizes = useMemo(() => {
    const set = new Set<string>();
    products.forEach(p => {
      if (p.size?.trim()) {
        p.size.split(',').forEach(s => {
          const clean = s.trim();
          if (clean) set.add(clean);
        });
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [products]);

  const activeProducts = products.filter(p => p.is_active !== false);
  const filtered = activeProducts.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(search.toLowerCase());
    const matchesStock = filterMode === 'todos' ? true : p.stock_quantity > 0;
    const matchesCategory = selectedCategory === 'todos' || (p.category?.trim().toLowerCase() === selectedCategory.toLowerCase());
    const matchesSize = selectedSize === 'todos' || (
      p.size ? p.size.split(',').map(s => s.trim().toLowerCase()).includes(selectedSize.toLowerCase()) : false
    );
    return matchesSearch && matchesStock && matchesCategory && matchesSize;
  });

  // TELA HOME
  if (isHome) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-between p-6">
        <header className="max-w-2xl mx-auto w-full flex items-center justify-between py-4">
          <div className="flex items-center gap-2">
            <span className="p-2.5 bg-slate-900 text-white rounded-2xl font-black text-sm">RH</span>
            <span className="font-extrabold text-slate-900 text-base">Revenda Hub</span>
          </div>
          <a href="/admin" className="text-xs font-bold text-slate-500 hover:text-slate-900">
            Acesso Gestor
          </a>
        </header>

        <main className="max-w-md mx-auto text-center space-y-6 my-auto">
          <div className="w-16 h-16 bg-slate-900 text-white rounded-3xl flex items-center justify-center mx-auto shadow-sm">
            <Store className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              Plataforma de Lojas Parceiras
            </h1>
            <p className="text-xs text-slate-500 leading-relaxed">
              Acesse a vitrine exclusiva da sua revenda digitando o endereço da sua loja ou cadastre uma nova.
            </p>
          </div>

          <div className="space-y-3 pt-2">
            <a
              href="/cadastro"
              className="w-full py-4 bg-slate-900 hover:bg-slate-800 text-white font-extrabold rounded-2xl flex items-center justify-center gap-2 shadow-sm transition text-xs"
            >
              <UserPlus className="w-4 h-4" /> Criar Minha Loja
            </a>
            <a
              href="/elitesneaker"
              className="w-full py-3.5 bg-white border border-slate-200 text-slate-700 font-bold rounded-2xl flex items-center justify-center gap-2 transition text-xs"
            >
              Ver Loja Demo: Elite Sneaker
            </a>
          </div>
        </main>

        <footer className="text-center text-[11px] text-slate-400 font-semibold py-4">
          Revenda Hub · Todos os direitos reservados
        </footer>
      </div>
    );
  }

  // TELA ADMIN MASTER
  if (isAdminParam) {
    if (!adminAuth) {
      return (
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-3xl p-6 max-w-sm w-full space-y-4 shadow-sm text-center">
            <div className="w-12 h-12 bg-slate-900 text-white rounded-2xl flex items-center justify-center mx-auto">
              <Lock className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-black text-slate-900">Acesso Master Hub</h2>
              <p className="text-xs text-slate-400 mt-0.5">Digite a senha para gerenciar os revendedores</p>
            </div>
            <form onSubmit={handleAdminLogin} className="space-y-3">
              <input
                type="password"
                placeholder="Senha Master"
                autoFocus
                value={passwordInput}
                onChange={e => setPasswordInput(e.target.value)}
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-center text-sm font-bold tracking-widest outline-none focus:border-slate-900"
              />
              <button
                type="submit"
                className="w-full py-3 bg-slate-900 text-white font-bold rounded-xl text-xs hover:bg-slate-800 transition"
              >
                Entrar no Painel
              </button>
            </form>
          </div>
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-[#F8FAFC] text-slate-900 font-sans pb-20">
        <header className="bg-white border-b border-slate-200 sticky top-0 z-20 px-4 py-3.5">
          <div className="max-w-2xl mx-auto flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="p-2 bg-slate-900 text-white rounded-xl font-black text-xs">RH</span>
              <div>
                <h1 className="text-sm font-black text-slate-900">Gestão de Revendedores</h1>
                <p className="text-[10px] text-slate-400 font-semibold">Revenda Hub Central</p>
              </div>
            </div>
            <a href="/" className="text-xs font-bold text-slate-500 hover:text-slate-900 px-3 py-1.5 bg-slate-100 rounded-xl">
              Voltar à Home
            </a>
          </div>
        </header>

        <main className="max-w-2xl mx-auto px-4 mt-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-black uppercase tracking-wider text-slate-400">
              Lojas Cadastradas ({allStores.length})
            </h2>
            <button onClick={loadAllStores} className="text-xs font-bold text-blue-600 hover:underline">
              Atualizar lista
            </button>
          </div>

          {loadingStores ? (
            <p className="text-center py-10 text-xs text-slate-400 font-medium">Carregando...</p>
          ) : (
            <div className="space-y-3">
              {allStores.map(s => {
                const isPending = s.status === 'pendente';
                const isBlocked = s.status === 'bloqueada';
                const isActive = s.status === 'ativa';

                return (
                  <div key={s.id} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-2xs">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-extrabold text-sm text-slate-900">{s.name}</h3>
                          <span
                            className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md ${
                              isPending
                                ? 'bg-amber-100 text-amber-700'
                                : isActive
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-red-100 text-red-700'
                            }`}
                          >
                            {s.status || 'ativa'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 font-medium mt-0.5">
                          Link direto: <a href={`/${s.slug}`} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline font-bold">/{s.slug}</a>
                        </p>
                        <p className="text-xs text-slate-500 font-medium">WhatsApp: {s.whatsapp}</p>
                        {s.plano_vencimento && (
                          <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-1 font-semibold">
                            <Calendar className="w-3 h-3 inline" /> Vencimento: {s.plano_vencimento}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-col gap-1.5 shrink-0">
                        {isPending && (
                          <button
                            onClick={() => handleUpdateStoreStatus(s.id, 'ativa')}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl flex items-center gap-1 shadow-2xs transition"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Aprovar Loja
                          </button>
                        )}

                        {isActive && (
                          <button
                            onClick={() => handleUpdateStoreStatus(s.id, 'bloqueada')}
                            className="px-3 py-1.5 bg-slate-100 hover:bg-red-50 text-slate-600 hover:text-red-600 font-bold text-xs rounded-xl flex items-center gap-1 transition"
                          >
                            <Ban className="w-3.5 h-3.5" /> Bloquear
                          </button>
                        )}

                        {isBlocked && (
                          <button
                            onClick={() => handleUpdateStoreStatus(s.id, 'ativa')}
                            className="px-3 py-1.5 bg-emerald-100 hover:bg-emerald-200 text-emerald-800 font-bold text-xs rounded-xl flex items-center gap-1 transition"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Reativar
                          </button>
                        )}

                        <button
                          onClick={() => handleRenewPlan(s.id)}
                          className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[11px] rounded-xl transition"
                        >
                          +30 Dias
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </main>
      </div>
    );
  }

  // LOJA NÃO ENCONTRADA
  if (!loading && storeNotFound) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <div className="bg-white border border-slate-200 rounded-3xl p-6 max-w-sm text-center space-y-3 shadow-sm">
          <div className="w-12 h-12 bg-red-50 text-red-500 rounded-2xl flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h2 className="text-base font-extrabold text-slate-900">Loja não encontrada</h2>
          <p className="text-xs text-slate-500 leading-relaxed">
            O endereço <strong>/{storeSlug}</strong> ainda não foi registrado ou ativado.
          </p>
          <a
            href="/"
            className="inline-block mt-2 px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold"
          >
            Voltar para o início
          </a>
        </div>
      </div>
    );
  }

  // LOJA PENDENTE
  if (!loading && store?.status === 'pendente') {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <div className="bg-white border border-slate-200 rounded-3xl p-6 max-w-sm text-center space-y-3 shadow-sm">
          <div className="w-12 h-12 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h2 className="text-base font-extrabold text-slate-900">{store.name}</h2>
          <p className="text-xs text-slate-500 leading-relaxed">
            Esta loja está em processo de aprovação pelo Hub e estará disponível em breve.
          </p>
        </div>
      </div>
    );
  }

  if (loading || !store) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center text-xs font-semibold text-slate-400 animate-pulse">
        Carregando loja...
      </div>
    );
  }

  // VITRINE OFICIAL DA LOJA (Sem botão de baixar imagem para cliente)
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 font-sans antialiased pb-32">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-100 shadow-xs">
        <div className="max-w-xl mx-auto px-4 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div 
              style={{ backgroundColor: store.primary_color || '#0b1329' }} 
              className="w-10 h-10 rounded-2xl flex items-center justify-center text-white font-black text-sm shadow-xs"
            >
              {store.name.substring(0, 2).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h1 className="text-sm font-extrabold text-slate-900 tracking-tight leading-none">
                  {store.name}
                </h1>
                <span className="flex h-2 w-2 relative">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
              </div>
              <p className="text-[11px] font-semibold text-slate-500 mt-0.5 flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-emerald-600 inline" /> Atendimento via WhatsApp
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowAdmin(true)}
              className="p-2 text-slate-400 hover:text-slate-800 hover:bg-slate-50 rounded-xl transition"
              title="Ajustar Preços e Baixar Fotos"
            >
              <Settings className="w-4 h-4" />
            </button>

            <button
              onClick={() => setShowCart(true)}
              className="relative p-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl shadow-xs transition"
            >
              <ShoppingBag className="w-4 h-4" />
              {cart.length > 0 && (
                <span className="absolute -top-1.5 -right-1.5 bg-emerald-500 text-white font-black text-[10px] w-5 h-5 rounded-full flex items-center justify-center border-2 border-white shadow-xs">
                  {cart.reduce((acc, i) => acc + i.quantity, 0)}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Banner da Loja */}
      <div className="max-w-xl mx-auto px-4 mt-3.5">
        <div 
          style={{ 
            background: `linear-gradient(135deg, ${store.primary_color || '#0b1329'} 0%, ${store.accent_color || '#0284c7'} 100%)` 
          }}
          className="text-white p-5 rounded-3xl shadow-sm relative overflow-hidden"
        >
          <div className="relative z-10 space-y-1.5">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider bg-white/10 px-2.5 py-0.5 rounded-full text-slate-200">
              <Sparkles className="w-3 h-3 text-amber-400" /> Catálogo Oficial
            </span>
            <h2 className="text-base font-black tracking-tight leading-snug">
              {store.name}
            </h2>
            <p className="text-xs text-slate-200 font-medium leading-relaxed">
              Adicione os modelos na sacola e envie diretamente para o nosso WhatsApp.
            </p>
          </div>
        </div>
      </div>

      {/* Busca e Filtros */}
      <div className="max-w-xl mx-auto px-4 mt-3.5 space-y-2.5">
        <div className="relative">
          <Search className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar por nome ou modelo..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-2xl text-xs font-medium placeholder-slate-400 outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 shadow-2xs transition"
          />
        </div>

        <div className="flex gap-2 text-xs font-bold">
          <button
            onClick={() => setFilterMode('todos')}
            className={`px-3 py-1.5 rounded-xl border text-[11px] transition ${
              filterMode === 'todos' 
                ? 'bg-slate-900 text-white border-slate-900 shadow-2xs' 
                : 'bg-white text-slate-600 border-slate-200'
            }`}
          >
            Todos ({products.length})
          </button>
          <button
            onClick={() => setFilterMode('disponiveis')}
            className={`px-3 py-1.5 rounded-xl border text-[11px] transition ${
              filterMode === 'disponiveis' 
                ? 'bg-slate-900 text-white border-slate-900 shadow-2xs' 
                : 'bg-white text-slate-600 border-slate-200'
            }`}
          >
            Apenas em Estoque
          </button>
        </div>

        {availableCategories.length > 0 && (
          <div className="space-y-1">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block px-1">
              Categorias
            </span>
            <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              <button
                onClick={() => setSelectedCategory('todos')}
                className={`px-3 py-1 rounded-xl text-xs font-bold whitespace-nowrap transition border ${
                  selectedCategory === 'todos'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                Todas
              </button>
              {availableCategories.map(cat => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1 rounded-xl text-xs font-bold whitespace-nowrap transition border ${
                    selectedCategory.toLowerCase() === cat.toLowerCase()
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        )}

        {availableSizes.length > 0 && (
          <div className="space-y-1">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block px-1">
              Tamanhos
            </span>
            <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              <button
                onClick={() => setSelectedSize('todos')}
                className={`px-2.5 py-1 rounded-xl text-xs font-bold whitespace-nowrap transition border ${
                  selectedSize === 'todos'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                Todos
              </button>
              {availableSizes.map(sz => (
                <button
                  key={sz}
                  onClick={() => setSelectedSize(sz)}
                  className={`px-2.5 py-1 rounded-xl text-xs font-bold whitespace-nowrap transition border min-w-[32px] text-center ${
                    selectedSize.toLowerCase() === sz.toLowerCase()
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Grid de Produtos */}
      <main className="max-w-xl mx-auto px-4 mt-4">
        {filtered.length === 0 ? (
          <div className="text-center py-14 bg-white border border-slate-200 rounded-3xl p-6 space-y-2">
            <ShoppingBag className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-xs font-bold text-slate-700">Nenhum produto disponível com esses filtros</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {filtered.map(p => {
              const price = getPrice(p);
              const inStock = p.stock_quantity > 0;

              return (
                <div
                  key={p.id}
                  className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden flex flex-col justify-between shadow-2xs hover:border-slate-400 transition"
                >
                  <div className="w-full aspect-square bg-slate-100 relative overflow-hidden flex items-center justify-center">
                    {p.image_url ? (
                      <img 
                        src={p.image_url} 
                        alt={p.name} 
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center text-slate-300 gap-1">
                        <ImageIcon className="w-7 h-7" />
                        <span className="text-[10px] font-semibold text-slate-400">Sem foto</span>
                      </div>
                    )}
                    <span
                      className={`absolute top-2 left-2 text-[9px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md ${
                        inStock ? 'bg-emerald-500 text-white shadow-2xs' : 'bg-slate-800/80 text-white backdrop-blur-xs'
                      }`}
                    >
                      {inStock ? 'Pronta Entrega' : 'Esgotado'}
                    </span>
                  </div>

                  <div className="p-3 flex flex-col justify-between flex-1">
                    <div>
                      <h3 className="font-extrabold text-xs text-slate-900 line-clamp-2 leading-snug">
                        {p.name}
                      </h3>
                      {p.size && (
                        <span className="inline-block text-[10px] font-bold text-slate-400 mt-1">
                          Tam: {p.size}
                        </span>
                      )}
                    </div>

                    <div className="mt-3 pt-2 border-t border-slate-100 flex items-end justify-between">
                      <div>
                        <span className="text-[9px] font-bold text-slate-400 block uppercase">
                          Valor
                        </span>
                        <span className="text-sm font-black text-slate-900">
                          R$ {price.toFixed(2)}
                        </span>
                      </div>

                      <button
                        disabled={!inStock}
                        onClick={() => addToCart(p)}
                        className={`p-2 rounded-xl font-bold flex items-center justify-center transition shadow-2xs ${
                          inStock
                            ? 'bg-slate-900 hover:bg-slate-800 text-white active:scale-95'
                            : 'bg-slate-100 text-slate-300 cursor-not-allowed'
                        }`}
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Botão Flutuante de Carrinho */}
      {cart.length > 0 && !showCart && (
        <div className="fixed bottom-4 left-4 right-4 z-20 max-w-xl mx-auto">
          <button
            onClick={() => setShowCart(true)}
            className="w-full py-3.5 px-5 bg-slate-900 hover:bg-slate-800 text-white font-extrabold rounded-2xl flex items-center justify-between shadow-2xl transition border border-slate-800"
          >
            <div className="flex items-center gap-2 text-xs">
              <span className="bg-emerald-500 text-slate-950 font-black px-2 py-0.5 rounded-lg text-[10px]">
                {cart.reduce((acc, i) => acc + i.quantity, 0)}
              </span>
              <span>Itens na sacola</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs font-black">
              <span>R$ {itemsTotal.toFixed(2)}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </button>
        </div>
      )}

      {/* Modal Carrinho */}
      {showCart && (
        <div className="fixed inset-0 bg-slate-950/60 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 backdrop-blur-xs">
          <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="font-black text-sm text-slate-900">Sua Sacola</h2>
                <p className="text-[11px] text-slate-400 font-medium">{store.name}</p>
              </div>
              <button onClick={() => setShowCart(false)} className="p-1 text-slate-400 hover:text-slate-900 rounded-full">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="divide-y divide-slate-100 max-h-52 overflow-y-auto space-y-2 pr-1">
              {cart.map(item => (
                <div key={item.product.id} className="pt-2 flex items-center justify-between text-xs">
                  <div className="flex-1 pr-2">
                    <p className="font-extrabold text-slate-900 leading-tight">{item.product.name}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">R$ {item.unitPrice.toFixed(2)} un</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex items-center border border-slate-200 rounded-lg bg-slate-50">
                      <button onClick={() => updateCartQtd(item.product.id, -1)} className="p-1 hover:bg-slate-200">
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="px-2 font-black text-xs">{item.quantity}</span>
                      <button onClick={() => updateCartQtd(item.product.id, 1)} className="p-1 hover:bg-slate-200">
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <span className="font-black min-w-[50px] text-right text-slate-900">
                      R$ {(item.unitPrice * item.quantity).toFixed(2)}
                    </span>
                    <button onClick={() => updateCartQtd(item.product.id, -item.quantity)} className="text-slate-300 hover:text-red-500 p-1">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-slate-100 pt-3 space-y-2">
              <label className="text-[11px] font-black text-slate-800 uppercase tracking-wider block">
                Seu Nome (para atendimento)
              </label>
              <input
                type="text"
                placeholder="Ex: Maria Eduarda"
                value={customerName}
                onChange={e => setCustomerName(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-slate-900 font-medium text-xs"
              />
            </div>

            <div className="border-t border-slate-100 pt-3 space-y-3">
              <div className="flex justify-between items-center text-xs font-black text-slate-900">
                <span>Total:</span>
                <span className="text-base font-black">R$ {itemsTotal.toFixed(2)}</span>
              </div>

              <button
                onClick={handleSendWhatsApp}
                className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-2xl flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 transition text-xs"
              >
                <MessageCircle className="w-4 h-4" /> Enviar Pedido no WhatsApp
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL ADMIN DO REVENDEDOR: BAIXAR FOTO + AJUSTE DE PREÇOS */}
      {showAdmin && (
        <div className="fixed inset-0 bg-slate-950/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white w-full max-w-md rounded-3xl p-5 max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="font-black text-sm text-slate-900">Painel do Revendedor</h2>
                <p className="text-[11px] text-slate-400 font-medium">{store.name}</p>
              </div>
              <button onClick={() => setShowAdmin(false)} className="p-1 hover:bg-slate-100 rounded-full">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="space-y-3">
              <p className="text-xs text-slate-500 font-medium leading-relaxed">
                Baixe as fotos oficiais para suas redes sociais e ajuste seus preços de venda:
              </p>

              <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto pr-1">
                {products.map(p => (
                  <div key={p.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2.5 flex-1 min-w-0">
                      <input
                        type="checkbox"
                        checked={editActiveList[p.id] ?? true}
                        onChange={e => setEditActiveList(prev => ({ ...prev, [p.id]: e.target.checked }))}
                        className="w-4 h-4 rounded text-slate-900 focus:ring-slate-900 cursor-pointer shrink-0"
                      />
                      
                      <div className="w-10 h-10 rounded-xl bg-slate-100 overflow-hidden shrink-0 border border-slate-200 flex items-center justify-center">
                        {p.image_url ? (
                          <img src={p.image_url} alt={p.name} className="w-full h-full object-cover" />
                        ) : (
                          <ImageIcon className="w-4 h-4 text-slate-300" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="font-extrabold text-slate-900 truncate">{p.name}</p>
                        <p className="text-[10px] text-slate-400">
                          Custo Hub: R$ {Number(p.price).toFixed(2)} | Estoque: {p.stock_quantity}
                        </p>
                        {p.image_url && (
                          <button
                            type="button"
                            onClick={() => handleDownloadImage(p.image_url!, p.name)}
                            className="mt-1 text-[11px] font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1"
                          >
                            <Download className="w-3 h-3" /> Baixar Foto
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 font-bold shrink-0">
                      <span className="text-slate-400">R$</span>
                      <input
                        type="number"
                        step="0.50"
                        min="0"
                        value={editPriceList[p.id] ?? Number(p.price)}
                        onChange={e => setEditPriceList(prev => ({ ...prev, [p.id]: parseFloat(e.target.value) || 0 }))}
                        className="w-20 p-1.5 border border-slate-200 rounded-lg text-right font-black outline-none focus:border-slate-900 bg-slate-50"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-slate-100 pt-3">
              <button
                disabled={savingAdmin}
                onClick={handleSaveAdmin}
                className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-black rounded-xl flex items-center justify-center gap-2 transition text-xs"
              >
                <Check className="w-3.5 h-3.5" />
                {savingAdmin ? 'Salvando...' : 'Salvar Alterações'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
