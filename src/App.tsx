import React, { useState, useEffect, useMemo, useRef } from 'react';
import { supabase } from './supabase';
import { 
  ShoppingBag, Search, Plus, Minus, Trash2, 
  MessageCircle, Settings, X, Check, ArrowRight, ShieldCheck, Sparkles, Image as ImageIcon,
  UserPlus, Store, AlertCircle, Lock, Calendar, CheckCircle2, Ban, Download, ArrowLeft, Layers, RotateCcw
} from 'lucide-react';
import DownloadsPage from './downloads/DownloadsPage';
const MASTER_PASSWORD = 'hub123';
interface ProductVariant {
  id?: string;
  size: string;
  color?: string;
  stock_quantity: number;
  image_url?: string;
}
interface ProductItem {
  id: string;
  name: string;
  price: number;
  cost_price?: number | null;
  promotional_price?: number | null;
  stock_quantity: number;
  image_url?: string;
  custom_price?: number;
  is_active?: boolean;
  category?: string;
  subcategory?: string;
  colors?: string;
  size?: string;
  variants?: ProductVariant[];
  media?: string[];
}
interface DisplayCardItem {
  key: string;
  product: ProductItem;
  colorName: string;
  coverImage: string;
  availableSizes: string[];
  totalColorStock: number;
}
interface CartItem {
  product: ProductItem;
  quantity: number;
  unitPrice: number;
  selectedSize: string;
  selectedColor: string;
}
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
export default function App() {
  const searchParams = useMemo(() => new URLSearchParams(window.location.search), []);
  const rawPath = window.location.pathname.replace(/^\/+|\/+$/g, '');
  if (rawPath === 'downloads') {
    return <DownloadsPage />;
  }
  const pathParts = rawPath ? rawPath.split('/') : [];
  const isMasterAdmin = rawPath === 'admin' || searchParams.get('admin') === 'true';
  const isRegister = rawPath === 'cadastro' || searchParams.get('cadastro') === 'true';
  const isStoreAdminRoute = pathParts.length > 1 && pathParts[1] === 'admin';
  const isHome = pathParts.length === 0 && !searchParams.get('loja');
  const storeSlug = !isHome && !isMasterAdmin && !isRegister
    ? pathParts[0] || searchParams.get('loja') || ''
    : '';
  const [store, setStore] = useState<StoreData | null>(null);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'todos' | 'disponiveis'>('todos');
  // Filtros de Categoria, Subcategoria e Tamanho sincronizados com a URL
  const [selectedCategory, setSelectedCategory] = useState<string>(searchParams.get('categoria') || 'todos');
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>(searchParams.get('subcategoria') || 'todos');
  const [selectedSize, setSelectedSize] = useState<string>(searchParams.get('tamanho') || 'todos');
  const [showCart, setShowCart] = useState(false);
  const [loading, setLoading] = useState(!isHome && !isMasterAdmin);
  const [storeNotFound, setStoreNotFound] = useState(false);
  const [customerName, setCustomerName] = useState('');
  // Modal com troca dinâmica de fotos e cores
  const [selectedProduct, setSelectedProduct] = useState<ProductItem | null>(null);
  const [chosenColor, setChosenColor] = useState<string>('Padrão');
  const [chosenSize, setChosenSize] = useState<string>('');
  const [chosenQuantity, setChosenQuantity] = useState(1);
  const [galleryIndex, setGalleryIndex] = useState(0);
  const galleryRef = useRef<HTMLDivElement>(null);
  // Admin da loja
  const [isStoreAdminView, setIsStoreAdminView] = useState(isStoreAdminRoute);
  const [storeAdminAuth, setStoreAdminAuth] = useState(false);
  const [storePassInput, setStorePassInput] = useState('');
  const [editPriceList, setEditPriceList] = useState<{ [productId: string]: number }>({});
  const [editActiveList, setEditActiveList] = useState<{ [productId: string]: boolean }>({});
  const [savingStoreAdmin, setSavingStoreAdmin] = useState(false);
  // Atualiza a URL sem recarregar a página (permite copiar e compartilhar o link filtrado)
  const updateFilterUrl = (cat: string, sub: string, tam: string) => {
    const params = new URLSearchParams(window.location.search);
    if (cat && cat !== 'todos') params.set('categoria', cat);
    else params.delete('categoria');
    if (sub && sub !== 'todos') params.set('subcategoria', sub);
    else params.delete('subcategoria');
    if (tam && tam !== 'todos') params.set('tamanho', tam);
    else params.delete('tamanho');
    const query = params.toString();
    const newUrl = query ? `${window.location.pathname}?${query}` : window.location.pathname;
    window.history.replaceState({}, '', newUrl);
  };
  const handleSelectCategory = (cat: string) => {
    setSelectedCategory(cat);
    setSelectedSubcategory('todos');
    updateFilterUrl(cat, 'todos', selectedSize);
  };
  const handleSelectSubcategory = (sub: string) => {
    setSelectedSubcategory(sub);
    updateFilterUrl(selectedCategory, sub, selectedSize);
  };
  const handleSelectSize = (tam: string) => {
    setSelectedSize(tam);
    updateFilterUrl(selectedCategory, selectedSubcategory, tam);
  };
  const handleClearAllFilters = () => {
    setSelectedCategory('todos');
    setSelectedSubcategory('todos');
    setSelectedSize('todos');
    setSearch('');
    updateFilterUrl('todos', 'todos', 'todos');
  };
  useEffect(() => {
    if (!isHome && !isMasterAdmin && !isRegister && storeSlug) {
      loadStoreData();
    } else {
      setLoading(false);
    }
  }, [storeSlug, isHome, isMasterAdmin, isRegister]);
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
      const { data: variantsData } = await supabase
        .from('product_variants')
        .select('*');
      const varMap = new Map<string, ProductVariant[]>();
      (variantsData || []).forEach((v: any) => {
        const arr = varMap.get(v.product_id) || [];
        arr.push(v);
        varMap.set(v.product_id, arr);
      });
      // Galeria de fotos extras (tabela product_media)
      const { data: mediaData } = await supabase
        .from('product_media')
        .select('product_id, url, position')
        .order('position', { ascending: true });
      const mediaMap = new Map<string, string[]>();
      (mediaData || []).forEach((m: any) => {
        const arr = mediaMap.get(m.product_id) || [];
        arr.push(m.url);
        mediaMap.set(m.product_id, arr);
      });
      const { data: customData } = await supabase
        .from('store_products')
        .select('*')
        .eq('store_id', storeData.id);
      const customMap = new Map((customData || []).map(cp => [cp.product_id, cp]));
      const initialPrices: { [key: string]: number } = {};
      const initialActives: { [key: string]: boolean } = {};
      const list: ProductItem[] = (baseProducts || []).map(p => {
        const custom = customMap.get(p.id);
        const defaultRetailPrice = Number(p.price);
        const finalPrice = custom?.custom_price !== undefined ? Number(custom.custom_price) : defaultRetailPrice;
        const active = custom?.is_active !== undefined ? custom.is_active : true;
        initialPrices[p.id] = finalPrice;
        initialActives[p.id] = active;
        return { 
          ...p, 
          custom_price: finalPrice, 
          is_active: active,
          variants: varMap.get(p.id) || [],
          media: mediaMap.get(p.id) || []
        };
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
  const getRetailPrice = (p: ProductItem) => p.custom_price ?? Number(p.price);
  const getHubCostPrice = (p: ProductItem) => p.cost_price !== null && p.cost_price !== undefined ? Number(p.cost_price) : Number(p.price);
  // Abertura do modal já pré-selecionando a cor do card clicado
  const handleOpenProductSelection = (product: ProductItem, initialColor?: string) => {
    setSelectedProduct(product);
    setChosenQuantity(1);
    setGalleryIndex(0);
    const hasVars = product.variants && product.variants.length > 0;
    if (hasVars) {
      const targetColor = initialColor && initialColor !== 'Padrão'
        ? initialColor
        : (product.variants![0].color || 'Padrão');
      setChosenColor(targetColor);
      const matchingVariants = product.variants!.filter(v => (v.color || 'Padrão').toLowerCase() === targetColor.toLowerCase());
      const firstAvail = matchingVariants.find(v => v.stock_quantity > 0) || matchingVariants[0] || product.variants![0];
      if (selectedSize !== 'todos') {
        const matchSize = matchingVariants.find(v => v.size.toLowerCase() === selectedSize.toLowerCase() && v.stock_quantity > 0);
        setChosenSize(matchSize ? matchSize.size : (firstAvail ? firstAvail.size : ''));
      } else {
        setChosenSize(firstAvail ? firstAvail.size : '');
      }
    } else {
      setChosenColor(product.colors || 'Padrão');
      setChosenSize(product.size || 'Único');
    }
  };
  // Cores disponíveis da peça com suas respectivas fotos (somente cores com estoque)
  const activeProductColors = useMemo(() => {
    if (!selectedProduct || !selectedProduct.variants || selectedProduct.variants.length === 0) {
      return selectedProduct?.colors ? [{ color: selectedProduct.colors, img: selectedProduct.image_url || '' }] : [{ color: 'Padrão', img: selectedProduct?.image_url || '' }];
    }
    const colorMap = new Map<string, string>();
    selectedProduct.variants.forEach(v => {
      const c = v.color?.trim() || 'Padrão';
      if (!colorMap.has(c)) {
        colorMap.set(c, v.image_url || selectedProduct.image_url || '');
      }
    });
    const withStock = Array.from(colorMap.entries()).filter(([color]) =>
      selectedProduct.variants!.some(
        v => (v.color?.trim() || 'Padrão') === color && v.stock_quantity > 0
      )
    );
    return withStock.map(([color, img]) => ({ color, img }));
  }, [selectedProduct]);
  // Galeria do modal: capa + fotos extras + fotos das cores com estoque
  const modalGallery = useMemo(() => {
    if (!selectedProduct) return [];
    const imgs: string[] = [];
    const push = (u?: string | null) => {
      if (u && !imgs.includes(u)) imgs.push(u);
    };
    push(selectedProduct.image_url);
    (selectedProduct.media || []).forEach(push);
    if (selectedProduct.variants && selectedProduct.variants.length > 0) {
      const colorStock = new Map<string, number>();
      selectedProduct.variants.forEach(v => {
        const c = (v.color?.trim() || 'Padrão').toLowerCase();
        colorStock.set(c, (colorStock.get(c) || 0) + (v.stock_quantity || 0));
      });
      selectedProduct.variants.forEach(v => {
        const c = (v.color?.trim() || 'Padrão').toLowerCase();
        if ((colorStock.get(c) || 0) > 0) push(v.image_url);
      });
    }
    return imgs;
  }, [selectedProduct]);
  const goToGallery = (idx: number) => {
    const el = galleryRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(idx, modalGallery.length - 1));
    el.scrollTo({ left: el.clientWidth * clamped, behavior: 'smooth' });
    setGalleryIndex(clamped);
  };
  const handleGalleryScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (!el.clientWidth) return;
    const idx = Math.round(el.scrollLeft / el.clientWidth);
    if (idx !== galleryIndex) setGalleryIndex(idx);
  };
  // Variações da cor atualmente selecionada no modal
  const variantsForChosenColor = useMemo(() => {
    if (!selectedProduct || !selectedProduct.variants) return [];
    return selectedProduct.variants.filter(
      v => (v.color || 'Padrão').toLowerCase() === chosenColor.toLowerCase()
    );
  }, [selectedProduct, chosenColor]);
  const handleConfirmAddToCart = () => {
    if (!selectedProduct) return;
    if (!chosenSize) {
      alert('Por favor, selecione um tamanho.');
      return;
    }
    setCart(prev => {
      const existingIndex = prev.findIndex(
        i => i.product.id === selectedProduct.id && i.selectedSize === chosenSize && i.selectedColor === chosenColor
      );
      if (existingIndex > -1) {
        return prev.map((item, idx) =>
          idx === existingIndex
            ? { ...item, quantity: item.quantity + chosenQuantity }
            : item
        );
      }
      return [
        ...prev,
        {
          product: selectedProduct,
          quantity: chosenQuantity,
          unitPrice: getRetailPrice(selectedProduct),
          selectedSize: chosenSize,
          selectedColor: chosenColor,
        },
      ];
    });
    setSelectedProduct(null);
    setShowCart(true);
  };
  const updateCartQtd = (index: number, delta: number) => {
    setCart(prev =>
      prev
        .map((item, idx) => {
          if (idx === index) {
            const next = item.quantity + delta;
            return next > 0 ? { ...item, quantity: next } : null;
          }
          return item;
        })
        .filter(Boolean) as CartItem[]
    );
  };
  const itemsTotal = cart.reduce((acc, i) => acc + i.unitPrice * i.quantity, 0);
  const handleSendWhatsApp = () => {
    if (!store || cart.length === 0) return;
    let msg = `🛍️ *NOVO PEDIDO - ${store.name.toUpperCase()}*\n`;
    msg += `━━━━━━━━━━━━━━━━━━━━━\n\n`;
    msg += `*ITENS ESCOLHIDOS:*\n`;
    cart.forEach(i => {
      msg += `▫️ *${i.quantity}x ${i.product.name}*\n`;
      msg += `   ▪️ Tamanho: *${i.selectedSize}*\n`;
      if (i.selectedColor && i.selectedColor !== 'Padrão') {
        msg += `   ▪️ Cor: *${i.selectedColor}*\n`;
      }
      msg += `   ▪️ Valor: R$ ${i.unitPrice.toFixed(2)} un → *R$ ${(i.unitPrice * i.quantity).toFixed(2)}*\n\n`;
    });
    msg += `━━━━━━━━━━━━━━━━━━━━━\n`;
    msg += `*TOTAL:* *R$ ${itemsTotal.toFixed(2)}*\n`;
    msg += `━━━━━━━━━━━━━━━━━━━━━\n\n`;
    msg += `👤 *Cliente:* ${customerName.trim() || 'Não informado'}\n\n`;
    msg += `Olá! Montei meu pedido no catálogo. Como combinamos o pagamento e a entrega?`;
    const cleanWhats = store.whatsapp.replace(/\D/g, '');
    window.open(`https://wa.me/55${cleanWhats}?text=${encodeURIComponent(msg)}`, '_blank');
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
  const handleSaveStoreAdmin = async () => {
    if (!store) return;
    setSavingStoreAdmin(true);
    try {
      const rows = products.map(p => ({
        store_id: store.id,
        product_id: p.id,
        custom_price: editPriceList[p.id] ?? Number(p.price),
        is_active: editActiveList[p.id] ?? true,
      }));
      const { error } = await supabase
        .from('store_products')
        .upsert(rows, { onConflict: 'store_id,product_id' });
      if (error) throw error;
      alert('Preços e catálogo atualizados com sucesso!');
      loadStoreData();
    } catch (e: any) {
      alert('Erro ao salvar: ' + e.message);
    } finally {
      setSavingStoreAdmin(false);
    }
  };
  // Categorias disponíveis
  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    products.forEach(p => {
      if (p.category?.trim()) set.add(p.category.trim());
    });
    return Array.from(set).sort();
  }, [products]);
  // Subcategorias disponíveis
  const availableSubcategories = useMemo(() => {
    const set = new Set<string>();
    products.forEach(p => {
      const matchCat = selectedCategory === 'todos' || (p.category?.trim().toLowerCase() === selectedCategory.toLowerCase());
      if (matchCat && p.subcategory?.trim()) {
        set.add(p.subcategory.trim());
      }
    });
    return Array.from(set).sort();
  }, [products, selectedCategory]);
  // Tamanhos disponíveis
  const availableSizes = useMemo(() => {
    const set = new Set<string>();
    products.forEach(p => {
      if (p.variants && p.variants.length > 0) {
        p.variants.forEach(v => { if (v.stock_quantity > 0) set.add(v.size.trim()); });
      } else if (p.size?.trim()) {
        p.size.split(',').forEach(s => set.add(s.trim()));
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [products]);
  // Desmembra visualmente por cor para exibir no feed (somente cores/produtos com estoque)
  const displayCards: DisplayCardItem[] = useMemo(() => {
    const activeProducts = products.filter(p => p.is_active !== false);
    const cards: DisplayCardItem[] = [];
    activeProducts.forEach(p => {
      if (p.variants && p.variants.length > 0) {
        const colorMap = new Map<string, ProductVariant[]>();
        p.variants.forEach(v => {
          const c = v.color?.trim() || 'Padrão';
          const list = colorMap.get(c) || [];
          list.push(v);
          colorMap.set(c, list);
        });
        colorMap.forEach((vars, colorName) => {
          const totalColorStock = vars.reduce((acc, v) => acc + (v.stock_quantity || 0), 0);
          if (totalColorStock <= 0) return; // cor esgotada não aparece na vitrine
          const varWithImg = vars.find(v => v.image_url);
          const coverImage = varWithImg?.image_url || p.image_url || '';
          const availableSizes = vars.filter(v => v.stock_quantity > 0).map(v => v.size);
          cards.push({
            key: `${p.id}-${colorName}`,
            product: p,
            colorName,
            coverImage,
            availableSizes,
            totalColorStock,
          });
        });
      } else {
        if ((p.stock_quantity || 0) <= 0) return; // produto sem estoque não aparece
        cards.push({
          key: p.id,
          product: p,
          colorName: p.colors || 'Padrão',
          coverImage: p.image_url || '',
          availableSizes: p.size ? p.size.split(',').map(s => s.trim()) : ['Único'],
          totalColorStock: p.stock_quantity,
        });
      }
    });
    return cards;
  }, [products]);
  // Filtro sobre os cards por cor
  const filteredCards = displayCards.filter(card => {
    const p = card.product;
    const matchesSearch = p.name.toLowerCase().includes(search.toLowerCase()) ||
      card.colorName.toLowerCase().includes(search.toLowerCase()) ||
      (p.category && p.category.toLowerCase().includes(search.toLowerCase())) ||
      (p.subcategory && p.subcategory.toLowerCase().includes(search.toLowerCase()));
    const matchesStock = filterMode === 'todos' ? true : card.totalColorStock > 0;
    const matchesCategory = selectedCategory === 'todos' || (p.category?.trim().toLowerCase() === selectedCategory.toLowerCase());
    const matchesSubcategory = selectedSubcategory === 'todos' || (p.subcategory?.trim().toLowerCase() === selectedSubcategory.toLowerCase());
    const matchesSize = selectedSize === 'todos' || card.availableSizes.some(s => s.toLowerCase() === selectedSize.toLowerCase());
    return matchesSearch && matchesStock && matchesCategory && matchesSubcategory && matchesSize;
  });
  const hasFilterActive = selectedCategory !== 'todos' || selectedSubcategory !== 'todos' || selectedSize !== 'todos' || search !== '';
  // ==========================================
  // 1. TELA ADMIN DA PRÓPRIA LOJA (REVENDEDOR)
  // ==========================================
  if (isStoreAdminView && store) {
    if (!storeAdminAuth) {
      return (
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
          <style>{`
            @media (max-width: 640px) {
              input, select, textarea { font-size: 16px !important; }
            }
          `}</style>
          <div className="bg-white border border-slate-200 rounded-3xl p-6 max-w-sm w-full space-y-4 shadow-sm text-center">
            <div className="w-12 h-12 bg-slate-900 text-white rounded-2xl flex items-center justify-center mx-auto">
              <Lock className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-black text-slate-900">Painel do Revendedor</h2>
              <p className="text-xs text-slate-400 mt-0.5">{store.name}</p>
            </div>
            <form onSubmit={(e) => {
              e.preventDefault();
              if (storePassInput === '123456' || storePassInput === MASTER_PASSWORD) {
                setStoreAdminAuth(true);
              } else {
                alert('Senha incorreta! (Padrão inicial: 123456)');
              }
            }} className="space-y-3">
              <input
                type="password"
                placeholder="Senha de Acesso"
                autoFocus
                value={storePassInput}
                onChange={e => setStorePassInput(e.target.value)}
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-center text-sm font-bold tracking-widest outline-none focus:border-slate-900"
              />
              <button
                type="submit"
                className="w-full py-3 bg-slate-900 text-white font-bold rounded-xl text-xs hover:bg-slate-800 transition"
              >
                Acessar Painel
              </button>
            </form>
            <button
              onClick={() => setIsStoreAdminView(false)}
              className="text-xs font-semibold text-slate-400 hover:text-slate-700"
            >
              Voltar para a vitrine
            </button>
          </div>
        </div>
      );
    }
    return (
      <div className="min-h-screen bg-[#F8FAFC] text-slate-900 font-sans pb-28">
        <style>{`
          @media (max-width: 640px) {
            input, select, textarea { font-size: 16px !important; }
          }
        `}</style>
        <header className="bg-white border-b border-slate-200 sticky top-0 z-20 px-4 py-3.5">
          <div className="max-w-2xl mx-auto flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsStoreAdminView(false)}
                className="p-1.5 hover:bg-slate-100 rounded-xl"
              >
                <ArrowLeft className="w-4 h-4 text-slate-700" />
              </button>
              <div>
                <h1 className="text-sm font-black text-slate-900">Painel de Gestão da Loja</h1>
                <p className="text-[10px] text-slate-400 font-semibold">{store.name}</p>
              </div>
            </div>
            <button
              onClick={handleSaveStoreAdmin}
              disabled={savingStoreAdmin}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-sm transition"
            >
              <Check className="w-3.5 h-3.5" />
              {savingStoreAdmin ? 'Salvando...' : 'Salvar Alterações'}
            </button>
          </div>
        </header>
        <main className="max-w-2xl mx-auto px-4 mt-6 space-y-4">
          <div className="bg-blue-50 border border-blue-100 rounded-2xl p-4 text-xs text-blue-900 space-y-1">
            <p className="font-bold flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-blue-600" /> Dica para o Revendedor:
            </p>
            <p className="text-blue-700 leading-relaxed">
              O <strong>Custo Hub</strong> é o seu valor de atacado. Defina ao lado o seu <strong>Preço de Venda</strong> para o seu cliente final na vitrine.
            </p>
          </div>
          <div className="space-y-3">
            {products.map(p => {
              const hubCost = getHubCostPrice(p);
              return (
                <div key={p.id} className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-2xs">
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <input
                      type="checkbox"
                      checked={editActiveList[p.id] ?? true}
                      onChange={e => setEditActiveList(prev => ({ ...prev, [p.id]: e.target.checked }))}
                      className="w-4 h-4 rounded text-slate-900 focus:ring-slate-900 cursor-pointer shrink-0"
                    />
                    <div className="w-14 h-14 rounded-xl bg-slate-100 overflow-hidden shrink-0 border border-slate-200 flex items-center justify-center">
                      {p.image_url ? (
                        <img src={p.image_url} alt={p.name} className="w-full h-full object-cover" />
                      ) : (
                        <ImageIcon className="w-5 h-5 text-slate-300" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="font-extrabold text-xs text-slate-900 truncate">{p.name}</p>
                      <p className="text-[11px] text-slate-400">
                        Custo Atacado Hub: <strong className="text-emerald-700">R$ {hubCost.toFixed(2)}</strong> | Estoque: <strong>{p.stock_quantity} un</strong>
                      </p>
                      {p.category && (
                        <p className="text-[10px] text-slate-400">
                          {p.category} {p.subcategory ? `• ${p.subcategory}` : ''}
                        </p>
                      )}
                      {p.image_url && (
                        <button
                          onClick={() => handleDownloadImage(p.image_url!, p.name)}
                          className="text-[11px] font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1 pt-0.5"
                        >
                          <Download className="w-3 h-3" /> Baixar Foto em Alta
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 self-end sm:self-center">
                    <span className="text-xs font-bold text-slate-500">Seu Preço de Venda:</span>
                    <div className="flex items-center bg-slate-50 border border-slate-200 rounded-xl px-2 py-1">
                      <span className="text-xs font-bold text-slate-400 mr-1">R$</span>
                      <input
                        type="number"
                        step="0.50"
                        min="0"
                        value={editPriceList[p.id] ?? Number(p.price)}
                        onChange={e => setEditPriceList(prev => ({ ...prev, [p.id]: parseFloat(e.target.value) || 0 }))}
                        className="w-20 bg-transparent text-right font-black text-xs outline-none"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </main>
      </div>
    );
  }
  // ==========================================
  // 2. TELA DA VITRINE (CLIENTES)
  // ==========================================
  if (loading || !store) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center text-xs font-semibold text-slate-400 animate-pulse">
        Carregando loja...
      </div>
    );
  }
  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-[#F8FAFC] text-slate-900 font-sans antialiased pb-32">
      <style>{`
        html, body, #root { width: 100%; max-width: 100%; overflow-x: hidden; }
        body { margin: 0; }
        @media (max-width: 640px) {
          input, select, textarea { font-size: 16px !important; }
        }
      `}</style>
      <header className="sticky top-0 z-30 w-full bg-white/95 backdrop-blur-md border-b border-slate-100 shadow-xs">
        <div className="max-w-xl mx-auto px-4 py-3.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div 
              style={{ backgroundColor: store.primary_color || '#0b1329' }} 
              className="w-10 h-10 shrink-0 rounded-2xl flex items-center justify-center text-white font-black text-sm shadow-xs"
            >
              {store.name.substring(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <h1 className="text-sm font-extrabold text-slate-900 tracking-tight leading-none truncate">
                  {store.name}
                </h1>
                <span className="flex h-2 w-2 relative shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
              </div>
              <p className="text-[11px] font-semibold text-slate-500 mt-0.5 flex items-center gap-1 truncate">
                <ShieldCheck className="w-3 h-3 text-emerald-600 inline shrink-0" /> Atendimento via WhatsApp
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setIsStoreAdminView(true)}
              className="p-2 text-slate-400 hover:text-slate-800 hover:bg-slate-50 rounded-xl transition"
              title="Painel do Lojista"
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
              Clique nas peças para ver todas as cores disponíveis e escolher seu tamanho.
            </p>
          </div>
        </div>
      </div>
      <div className="max-w-xl mx-auto px-4 mt-3.5 space-y-2.5">
        <div className="relative">
          <Search className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar por modelo, cor ou categoria..."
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
            Todos ({filteredCards.length})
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
        {/* Barra de Categorias */}
        {availableCategories.length > 0 && (
          <div className="space-y-1">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block px-1">
              Categorias
            </span>
            <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              <button
                onClick={() => handleSelectCategory('todos')}
                className={`px-3 py-1 rounded-xl text-xs font-bold whitespace-nowrap transition border ${
                  selectedCategory === 'todos' ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                Todas
              </button>
              {availableCategories.map(cat => (
                <button
                  key={cat}
                  onClick={() => handleSelectCategory(cat)}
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
        {/* Barra de Subcategorias */}
        {availableSubcategories.length > 0 && (
          <div className="space-y-1">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block px-1">
              Subcategorias
            </span>
            <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              <button
                onClick={() => handleSelectSubcategory('todos')}
                className={`px-2.5 py-1 rounded-xl text-xs font-bold whitespace-nowrap transition border ${
                  selectedSubcategory === 'todos' ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                Todas
              </button>
              {availableSubcategories.map(sub => (
                <button
                  key={sub}
                  onClick={() => handleSelectSubcategory(sub)}
                  className={`px-2.5 py-1 rounded-xl text-xs font-bold whitespace-nowrap transition border ${
                    selectedSubcategory.toLowerCase() === sub.toLowerCase()
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  {sub}
                </button>
              ))}
            </div>
          </div>
        )}
        {/* Barra de Tamanhos */}
        {availableSizes.length > 0 && (
          <div className="space-y-1">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block px-1">
              Filtrar por Tamanho
            </span>
            <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              <button
                onClick={() => handleSelectSize('todos')}
                className={`px-2.5 py-1 rounded-xl text-xs font-bold whitespace-nowrap transition border ${
                  selectedSize === 'todos' ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                Todos
              </button>
              {availableSizes.map(sz => (
                <button
                  key={sz}
                  onClick={() => handleSelectSize(sz)}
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
        {/* Indicador de Filtro Ativo com Botão Limpar */}
        {hasFilterActive && (
          <div className="flex items-center justify-between bg-slate-100/90 px-3 py-1.5 rounded-xl text-[11px] font-medium text-slate-600">
            <span className="truncate pr-2">
              Filtro ativo: {selectedCategory !== 'todos' && `[${selectedCategory}] `}
              {selectedSubcategory !== 'todos' && `[${selectedSubcategory}] `}
              {selectedSize !== 'todos' && `[Tam: ${selectedSize}] `}
              {search && `"${search}"`}
            </span>
            <button
              onClick={handleClearAllFilters}
              className="text-red-600 font-bold flex items-center gap-1 hover:underline shrink-0"
            >
              <RotateCcw className="w-3 h-3" /> Limpar
            </button>
          </div>
        )}
      </div>
      {/* Grid Principal com os cards separados por Cor */}
      <main className="max-w-xl mx-auto px-4 mt-4">
        {filteredCards.length === 0 ? (
          <div className="text-center py-14 bg-white border border-slate-200 rounded-3xl p-6 space-y-2">
            <ShoppingBag className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-xs font-bold text-slate-700">Nenhum produto encontrado</p>
            {hasFilterActive && (
              <button
                onClick={handleClearAllFilters}
                className="text-xs text-blue-600 font-bold underline"
              >
                Limpar filtros e ver todos
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {filteredCards.map(card => {
              const p = card.product;
              const retailPrice = getRetailPrice(p);
              const inStock = card.totalColorStock > 0;
              return (
                <div
                  key={card.key}
                  onClick={() => inStock && handleOpenProductSelection(p, card.colorName)}
                  className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden flex flex-col justify-between shadow-2xs hover:border-slate-400 transition cursor-pointer group"
                >
                  <div className="w-full aspect-square bg-slate-100 relative overflow-hidden flex items-center justify-center">
                    {card.coverImage ? (
                      <img 
                        src={card.coverImage} 
                        alt={`${p.name} - ${card.colorName}`} 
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
                      <h3 className="font-extrabold text-xs text-slate-900 line-clamp-2 leading-snug group-hover:text-blue-600 transition">
                        {p.name}
                      </h3>
                      <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                        {card.colorName && card.colorName !== 'Padrão' && (
                          <span className="text-[10px] font-bold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded-md">
                            {card.colorName}
                          </span>
                        )}
                        {p.subcategory && (
                          <span className="text-[10px] font-medium text-slate-400">
                            {p.subcategory}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="mt-3 pt-2 border-t border-slate-100 flex items-end justify-between">
                      <div>
                        <span className="text-[9px] font-bold text-slate-400 block uppercase">
                          Valor
                        </span>
                        <span className="text-sm font-black text-slate-900">
                          R$ {retailPrice.toFixed(2)}
                        </span>
                      </div>
                      <button
                        disabled={!inStock}
                        className={`p-2 rounded-xl font-bold flex items-center justify-center transition shadow-2xs ${
                          inStock
                            ? 'bg-slate-900 group-hover:bg-blue-600 text-white'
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
      {/* Modal do Produto com Galeria de Fotos e Cores */}
      {selectedProduct && (
        <div className="fixed inset-0 bg-slate-950/60 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 max-h-[92vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="min-w-0 pr-2">
                <h2 className="font-black text-sm text-slate-900 truncate">{selectedProduct.name}</h2>
                <span className="text-sm font-black text-emerald-600">
                  R$ {getRetailPrice(selectedProduct).toFixed(2)}
                </span>
              </div>
              <button onClick={() => setSelectedProduct(null)} className="p-1 text-slate-400 hover:text-slate-900 rounded-full">
                <X className="w-5 h-5" />
              </button>
            </div>
            {/* GALERIA DE FOTOS (capa + extras + cores com estoque) — foto inteira sem corte */}
            {modalGallery.length > 0 ? (
              <div className="space-y-2">
                <div className="relative w-full aspect-square rounded-2xl overflow-hidden bg-white border border-slate-200">
                  <div
                    ref={galleryRef}
                    onScroll={handleGalleryScroll}
                    className="flex w-full h-full overflow-x-auto snap-x snap-mandatory no-scrollbar"
                  >
                    {modalGallery.map((url, idx) => (
                      <div key={idx} className="w-full h-full shrink-0 snap-center flex items-center justify-center bg-white">
                        <img
                          src={url}
                          alt={`${selectedProduct.name} foto ${idx + 1}`}
                          className="w-full h-full object-contain"
                        />
                      </div>
                    ))}
                  </div>
                  {modalGallery.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() => goToGallery(galleryIndex - 1)}
                        disabled={galleryIndex <= 0}
                        className="absolute left-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-white/85 text-slate-800 shadow-sm transition disabled:opacity-30"
                        aria-label="Foto anterior"
                      >
                        <ArrowLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => goToGallery(galleryIndex + 1)}
                        disabled={galleryIndex >= modalGallery.length - 1}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-white/85 text-slate-800 shadow-sm transition disabled:opacity-30"
                        aria-label="Próxima foto"
                      >
                        <ArrowRight className="w-4 h-4" />
                      </button>
                      <span className="absolute bottom-2 right-2 bg-slate-900/70 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                        {galleryIndex + 1}/{modalGallery.length}
                      </span>
                    </>
                  )}
                </div>
                {modalGallery.length > 1 && (
                  <div className="flex justify-center gap-1.5">
                    {modalGallery.map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => goToGallery(idx)}
                        className={`h-1.5 rounded-full transition-all ${
                          idx === galleryIndex ? 'w-4 bg-slate-900' : 'w-1.5 bg-slate-300'
                        }`}
                        aria-label={`Ir para foto ${idx + 1}`}
                      />
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="w-full aspect-square rounded-2xl overflow-hidden bg-slate-50 border border-slate-200 flex items-center justify-center text-slate-300">
                <ImageIcon className="w-10 h-10" />
              </div>
            )}
            {/* Seletor de Cores com Miniaturas (somente cores com estoque) */}
            {activeProductColors.length > 1 && (
              <div className="space-y-1.5">
                <label className="text-[11px] font-black text-slate-800 uppercase tracking-wider block">
                  Escolha a Cor: <span className="text-blue-600 font-bold ml-1">{chosenColor}</span>
                </label>
                <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                  {activeProductColors.map(({ color, img }) => {
                    const isSelected = chosenColor.toLowerCase() === color.toLowerCase();
                    return (
                      <button
                        key={color}
                        type="button"
                        onClick={() => {
                          setChosenColor(color);
                          const varsInThisColor = selectedProduct.variants?.filter(
                            v => (v.color || 'Padrão').toLowerCase() === color.toLowerCase()
                          ) || [];
                          const firstAvail = varsInThisColor.find(v => v.stock_quantity > 0) || varsInThisColor[0];
                          if (firstAvail) setChosenSize(firstAvail.size);
                          const colorImg = varsInThisColor.find(v => v.image_url)?.image_url;
                          if (colorImg) {
                            const idx = modalGallery.indexOf(colorImg);
                            if (idx >= 0) goToGallery(idx);
                          }
                        }}
                        className={`flex items-center gap-1.5 p-1.5 pr-3 rounded-xl border text-xs font-bold transition shrink-0 ${
                          isSelected
                            ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                        }`}
                      >
                        {img && (
                          <div className="w-6 h-6 rounded-lg overflow-hidden bg-slate-100 shrink-0">
                            <img src={img} alt={color} className="w-full h-full object-cover" />
                          </div>
                        )}
                        <span>{color}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            {/* Seletor de Tamanhos correspondente à cor selecionada */}
            <div className="space-y-2">
              <label className="text-[11px] font-black text-slate-800 uppercase tracking-wider block">
                Escolha o Tamanho:
              </label>
              {variantsForChosenColor.length > 0 ? (
                <div className="grid grid-cols-4 gap-2">
                  {variantsForChosenColor.map((v, idx) => {
                    const inStock = v.stock_quantity > 0;
                    const isSelected = chosenSize === v.size;
                    return (
                      <button
                        key={idx}
                        disabled={!inStock}
                        type="button"
                        onClick={() => setChosenSize(v.size)}
                        className={`py-2 px-1 rounded-xl font-black text-xs border flex flex-col items-center justify-center transition ${
                          !inStock
                            ? 'bg-slate-50 text-slate-300 border-slate-200 line-through cursor-not-allowed'
                            : isSelected
                            ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                        }`}
                      >
                        <span>{v.size}</span>
                        <span className="text-[9px] font-normal opacity-70">
                          {inStock ? `${v.stock_quantity} un` : 'Esgotado'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700">
                  Tamanho Único
                </div>
              )}
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <span className="text-xs font-black text-slate-800 uppercase">Quantidade:</span>
              <div className="flex items-center border border-slate-200 rounded-xl bg-slate-50">
                <button
                  type="button"
                  onClick={() => setChosenQuantity(Math.max(1, chosenQuantity - 1))}
                  className="p-2 hover:bg-slate-200"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="px-3 font-black text-xs">{chosenQuantity}</span>
                <button
                  type="button"
                  onClick={() => setChosenQuantity(chosenQuantity + 1)}
                  className="p-2 hover:bg-slate-200"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <button
              onClick={handleConfirmAddToCart}
              className="w-full py-3.5 bg-slate-900 hover:bg-slate-800 text-white font-black rounded-2xl flex items-center justify-center gap-2 shadow-lg transition text-xs"
            >
              <ShoppingBag className="w-4 h-4" /> Adicionar na Sacola
            </button>
          </div>
        </div>
      )}
      {/* Botão Flutuante da Sacola */}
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
      {/* Drawer da Sacola */}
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
              {cart.map((item, index) => (
                <div key={index} className="pt-2 flex items-center justify-between text-xs">
                  <div className="flex-1 pr-2">
                    <p className="font-extrabold text-slate-900 leading-tight">{item.product.name}</p>
                    <p className="text-[11px] font-bold text-blue-600 mt-0.5">
                      Tam: {item.selectedSize} {item.selectedColor && item.selectedColor !== 'Padrão' && `• ${item.selectedColor}`}
                    </p>
                    <p className="text-[10px] text-slate-400">R$ {item.unitPrice.toFixed(2)} un</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex items-center border border-slate-200 rounded-lg bg-slate-50">
                      <button onClick={() => updateCartQtd(index, -1)} className="p-1 hover:bg-slate-200">
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="px-2 font-black text-xs">{item.quantity}</span>
                      <button onClick={() => updateCartQtd(index, 1)} className="p-1 hover:bg-slate-200">
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <span className="font-black min-w-[50px] text-right text-slate-900">
                      R$ {(item.unitPrice * item.quantity).toFixed(2)}
                    </span>
                    <button onClick={() => updateCartQtd(index, -item.quantity)} className="text-slate-300 hover:text-red-500 p-1">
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
    </div>
  );
}
