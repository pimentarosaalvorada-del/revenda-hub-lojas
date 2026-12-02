import React, { useState, useEffect } from 'react';
import { supabase } from './supabase';
import { 
  ShoppingBag, Search, Plus, Minus, Trash2, Bike, Store as StoreIcon, 
  MessageCircle, Settings, X, Check, ArrowRight, ShieldCheck, Sparkles, Image as ImageIcon
} from 'lucide-react';

interface StoreData {
  id: string;
  name: string;
  slug: string;
  whatsapp: string;
  primary_color: string;
  accent_color: string;
  delivery_fee: number;
}

interface ProductItem {
  id: string;
  name: string;
  price: number;
  stock_quantity: number;
  image_url?: string;
  custom_price?: number;
  is_active?: boolean;
}

interface CartItem {
  product: ProductItem;
  quantity: number;
  unitPrice: number;
}

export default function App() {
  const [store, setStore] = useState<StoreData>({
    id: 'loja-modelo',
    name: 'Loja Modelo Hub',
    slug: 'loja-modelo',
    whatsapp: '51981838571',
    primary_color: '#0f172a',
    accent_color: '#10b981',
    delivery_fee: 10.00,
  });

  const [products, setProducts] = useState<ProductItem[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'todos' | 'disponiveis'>('todos');
  const [showCart, setShowCart] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  // Pedido
  const [isDelivery, setIsDelivery] = useState(true);
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');

  // Admin
  const [editPriceList, setEditPriceList] = useState<{ [productId: string]: number }>({});
  const [editActiveList, setEditActiveList] = useState<{ [productId: string]: boolean }>({});
  const [savingAdmin, setSavingAdmin] = useState(false);

  const searchParams = new URLSearchParams(window.location.search);
  const storeSlug = searchParams.get('loja') || 'loja-modelo';

  useEffect(() => {
    loadStoreData();
  }, [storeSlug]);

  const loadStoreData = async () => {
    setLoading(true);
    try {
      const { data: storeData } = await supabase
        .from('stores')
        .select('*')
        .eq('slug', storeSlug)
        .maybeSingle();

      if (storeData) setStore(storeData);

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
    } finally {
      setLoading(false);
    }
  };

  const getPrice = (p: ProductItem) => p.custom_price ?? Number(p.price);

  const addToCart = (product: ProductItem) => {
    if (product.stock_quantity <= 0) return;

    setCart(prev => {
      const existing = prev.find(i => i.product.id === product.id);
      if (existing) {
        if (existing.quantity >= product.stock_quantity) {
          alert('Quantidade máxima em estoque atingida!');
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
  const deliveryTax = isDelivery ? Number(store.delivery_fee || 0) : 0;
  const finalTotal = itemsTotal + deliveryTax;

  const handleSendWhatsApp = () => {
    if (cart.length === 0) return;

    if (isDelivery && (!customerName.trim() || !address.trim())) {
      alert('Por favor, informe seu Nome e Endereço para entrega!');
      return;
    }

    let msg = `🛍️ *NOVO PEDIDO - ${store.name.toUpperCase()}*\n`;
    msg += `━━━━━━━━━━━━━━━━━━━━━━\n\n`;
    msg += `*ITENS DO PEDIDO:*\n`;
    cart.forEach(i => {
      msg += `▫️ ${i.quantity}x ${i.product.name}\n   R$ ${i.unitPrice.toFixed(2)} un → *R$ ${(i.unitPrice * i.quantity).toFixed(2)}*\n`;
    });

    msg += `\n━━━━━━━━━━━━━━━━━━━━━━\n`;
    msg += `*Subtotal:* R$ ${itemsTotal.toFixed(2)}\n`;
    if (isDelivery) {
      msg += `*Tele-entrega:* R$ ${deliveryTax.toFixed(2)}\n`;
      msg += `*Forma:* Tele-entrega\n`;
    } else {
      msg += `*Forma:* Retirada no Balcão\n`;
    }
    msg += `*TOTAL A PAGAR:* *R$ ${finalTotal.toFixed(2)}*\n`;
    msg += `━━━━━━━━━━━━━━━━━━━━━━\n\n`;

    msg += `*DADOS DO CLIENTE:*\n`;
    msg += `👤 *Nome:* ${customerName || 'Não informado'}\n`;
    if (phone) msg += `📱 *WhatsApp:* ${phone}\n`;
    if (isDelivery) msg += `📍 *Endereço:* ${address}\n`;
    if (notes) msg += `📝 *Obs:* ${notes}\n`;

    const cleanWhats = store.whatsapp.replace(/\D/g, '');
    window.open(`https://wa.me/55${cleanWhats}?text=${encodeURIComponent(msg)}`, '_blank');
  };

  const handleSaveAdmin = async () => {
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

      alert('Configurações salvas!');
      setShowAdmin(false);
      loadStoreData();
    } catch (e: any) {
      alert('Erro ao salvar: ' + e.message);
    } finally {
      setSavingAdmin(false);
    }
  };

  const activeProducts = products.filter(p => p.is_active !== false);
  const filtered = activeProducts.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(search.toLowerCase());
    const matchesFilter = filterMode === 'todos' ? true : p.stock_quantity > 0;
    return matchesSearch && matchesFilter;
  });

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 font-sans antialiased pb-32">
      {/* Topo / Header Minimalista */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-100 shadow-xs">
        <div className="max-w-xl mx-auto px-4 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div 
              style={{ backgroundColor: store.primary_color || '#0f172a' }} 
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
                <ShieldCheck className="w-3 h-3 text-emerald-600 inline" /> Atendimento Oficial
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowAdmin(true)}
              className="p-2 text-slate-400 hover:text-slate-800 hover:bg-slate-50 rounded-xl transition"
              title="Ajustar Preços e Produtos"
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

      {/* Hero Card */}
      <div className="max-w-xl mx-auto px-4 mt-3.5">
        <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 text-white p-5 rounded-3xl shadow-sm relative overflow-hidden">
          <div className="relative z-10 space-y-1.5">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider bg-white/10 px-2.5 py-0.5 rounded-full text-slate-200">
              <Sparkles className="w-3 h-3 text-amber-400" /> Coleção Disponível
            </span>
            <h2 className="text-base font-black tracking-tight leading-snug">
              Peças Selecionadas & Pronta Entrega
            </h2>
            <p className="text-xs text-slate-300 font-medium leading-relaxed">
              Adicione os itens ao carrinho e confirme com a loja via WhatsApp.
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
            placeholder="Buscar produto..."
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
            Apenas Disponíveis
          </button>
        </div>
      </div>

      {/* Grid de Produtos */}
      <main className="max-w-xl mx-auto px-4 mt-4">
        {loading ? (
          <div className="text-center py-16 text-slate-400 text-xs font-semibold animate-pulse">
            Carregando catálogo...
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-14 bg-white border border-slate-200 rounded-3xl p-6 space-y-2">
            <ShoppingBag className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-xs font-bold text-slate-700">Nenhum produto encontrado</p>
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
                  {/* Imagem / Placeholder */}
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
                    <h3 className="font-extrabold text-xs text-slate-900 line-clamp-2 leading-snug">
                      {p.name}
                    </h3>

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

      {/* Floating Cart Button */}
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
              <span>Itens no carrinho</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs font-black">
              <span>R$ {itemsTotal.toFixed(2)}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </button>
        </div>
      )}

      {/* Drawer do Carrinho */}
      {showCart && (
        <div className="fixed inset-0 bg-slate-950/60 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 backdrop-blur-xs">
          <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 max-h-[92vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="font-black text-sm text-slate-900">Seu Pedido</h2>
                <p className="text-[11px] text-slate-400 font-medium">Revise antes de enviar para o WhatsApp</p>
              </div>
              <button onClick={() => setShowCart(false)} className="p-1 text-slate-400 hover:text-slate-900 rounded-full">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Itens */}
            <div className="divide-y divide-slate-100 max-h-40 overflow-y-auto space-y-2 pr-1">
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

            {/* Entrega */}
            <div className="border-t border-slate-100 pt-3 space-y-2">
              <label className="text-[11px] font-black text-slate-800 uppercase tracking-wider block">
                Forma de Recebimento
              </label>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setIsDelivery(false)}
                  className={`py-2.5 rounded-xl font-extrabold border flex items-center justify-center gap-1.5 transition ${
                    !isDelivery 
                      ? 'bg-slate-900 text-white border-slate-900 shadow-2xs' 
                      : 'bg-slate-50 text-slate-600 border-slate-200'
                  }`}
                >
                  <StoreIcon className="w-3.5 h-3.5" /> Balcão
                </button>
                <button
                  type="button"
                  onClick={() => setIsDelivery(true)}
                  className={`py-2.5 rounded-xl font-extrabold border flex items-center justify-center gap-1.5 transition ${
                    isDelivery 
                      ? 'bg-slate-900 text-white border-slate-900 shadow-2xs' 
                      : 'bg-slate-50 text-slate-600 border-slate-200'
                  }`}
                >
                  <Bike className="w-3.5 h-3.5" /> Tele (+R$ {Number(store.delivery_fee).toFixed(2)})
                </button>
              </div>

              <div className="space-y-2 pt-1 text-xs">
                <input
                  type="text"
                  placeholder="Seu Nome completo *"
                  value={customerName}
                  onChange={e => setCustomerName(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-slate-900 font-medium"
                />
                <input
                  type="text"
                  placeholder="Seu WhatsApp (opcional)"
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-slate-900 font-medium"
                />

                {isDelivery && (
                  <input
                    type="text"
                    placeholder="Endereço Completo (Rua, nº, bairro) *"
                    value={address}
                    onChange={e => setAddress(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-slate-900 font-medium"
                  />
                )}

                <input
                  type="text"
                  placeholder="Observação (troco, etc.)"
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-slate-900 font-medium"
                />
              </div>
            </div>

            {/* Total e Checkout */}
            <div className="border-t border-slate-100 pt-3 space-y-3">
              <div className="flex justify-between items-center text-xs font-black text-slate-900">
                <span>Total a pagar:</span>
                <span className="text-base font-black">R$ {finalTotal.toFixed(2)}</span>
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

      {/* Modal Admin */}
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
              <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto pr-1">
                {products.map(p => (
                  <div key={p.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2 flex-1">
                      <input
                        type="checkbox"
                        checked={editActiveList[p.id] ?? true}
                        onChange={e => setEditActiveList(prev => ({ ...prev, [p.id]: e.target.checked }))}
                        className="w-4 h-4 rounded text-slate-900 focus:ring-slate-900"
                      />
                      <div>
                        <p className="font-extrabold text-slate-900 leading-tight">{p.name}</p>
                        <p className="text-[10px] text-slate-400">Custo: R$ {Number(p.price).toFixed(2)}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 font-bold">
                      <span className="text-slate-400">R$</span>
                      <input
                        type="number"
                        step="0.50"
                        min="0"
                        value={editPriceList[p.id] ?? Number(p.price)}
                        onChange={e => setEditPriceList(prev => ({ ...prev, [p.id]: parseFloat(e.target.value) || 0 }))}
                        className="w-18 p-1.5 border border-slate-200 rounded-lg text-right font-black outline-none focus:border-slate-900 bg-slate-50"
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
                {savingAdmin ? 'Salvando...' : 'Salvar Preços'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
