import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from '../supabase';
import { Download, Search, Lock, LogOut, Image as ImageIcon, Loader2 } from 'lucide-react';

// ====== SENHA DO GRUPO: troque aqui pelo que você quiser ======
const ACCESS_PASSWORD = 'grupo2026';
const SESSION_KEY = 'central_midias_ok';

interface VariantRow {
  product_id: string;
  size: string;
  color?: string | null;
  image_url?: string | null;
  stock_quantity: number;
}

interface ProductRow {
  id: string;
  name: string;
  image_url?: string | null;
  is_active?: boolean | null;
}

interface MediaRow {
  product_id: string;
  url: string;
  position?: number | null;
}

interface MediaItem {
  url: string;
  productName: string;
  label: string;
}

function slugify(text: string) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function fileExtension(url: string) {
  const clean = url.split('?')[0];
  const match = clean.match(/\.([a-zA-Z0-9]+)$/);
  return match ? match[1].toLowerCase() : 'jpg';
}

export default function DownloadsPage() {
  const [unlocked, setUnlocked] = useState<boolean>(
    () => sessionStorage.getItem(SESSION_KEY) === '1'
  );
  const [passInput, setPassInput] = useState('');
  const [passError, setPassError] = useState(false);

  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [products, setProducts] = useState<ProductRow[]>([]);
  const [variants, setVariants] = useState<VariantRow[]>([]);
  const [media, setMedia] = useState<MediaRow[]>([]);

  const [search, setSearch] = useState('');
  const [busyUrl, setBusyUrl] = useState<string | null>(null);

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (passInput.trim() === ACCESS_PASSWORD) {
      sessionStorage.setItem(SESSION_KEY, '1');
      setUnlocked(true);
      setPassError(false);
      setPassInput('');
    } else {
      setPassError(true);
    }
  };

  const handleLock = () => {
    sessionStorage.removeItem(SESSION_KEY);
    setUnlocked(false);
  };

  useEffect(() => {
    if (!unlocked) return;
    let alive = true;

    const load = async () => {
      setLoading(true);
      setLoadError('');
      try {
        const [prodsRes, varsRes, mediaRes] = await Promise.all([
          supabase
            .from('products')
            .select('id, name, image_url, is_active')
            .order('name'),
          supabase
            .from('product_variants')
            .select('product_id, size, color, image_url, stock_quantity'),
          supabase
            .from('product_media')
            .select('product_id, url, position')
            .order('position', { ascending: true }),
        ]);

        if (prodsRes.error) throw prodsRes.error;
        if (varsRes.error) throw varsRes.error;
        if (mediaRes.error) throw mediaRes.error;
        if (!alive) return;

        setProducts((prodsRes.data || []) as ProductRow[]);
        setVariants((varsRes.data || []) as VariantRow[]);
        setMedia((mediaRes.data || []) as MediaRow[]);
      } catch (err: any) {
        if (alive) {
          setLoadError(err?.message || 'Não foi possível carregar as mídias.');
        }
      } finally {
        if (alive) setLoading(false);
      }
    };

    load();
    return () => {
      alive = false;
    };
  }, [unlocked]);

  const items: MediaItem[] = useMemo(() => {
    const list: MediaItem[] = [];
    const seen = new Set<string>();

    products.forEach((p) => {
      if (p.is_active === false) return;

      const push = (url?: string | null, label?: string) => {
        if (!url || seen.has(url)) return;
        seen.add(url);
        list.push({
          url,
          productName: p.name,
          label: label || 'Foto',
        });
      };

      push(p.image_url, 'Capa');

      media
        .filter((m) => m.product_id === p.id)
        .forEach((m, index) => push(m.url, `Foto ${index + 1}`));

      variants
        .filter((v) => v.product_id === p.id && v.image_url)
        .forEach((v) => {
          push(v.image_url, v.color ? `Cor ${v.color}` : `Tam ${v.size}`);
        });
    });

    return list;
  }, [products, variants, media]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.productName.toLowerCase().includes(q) ||
        item.label.toLowerCase().includes(q)
    );
  }, [items, search]);

  const handleDownload = async (item: MediaItem) => {
    setBusyUrl(item.url);
    try {
      const response = await fetch(item.url);
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `${slugify(item.productName)}-${slugify(item.label)}.${fileExtension(item.url)}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(blobUrl);
    } catch {
      window.open(item.url, '_blank');
    } finally {
      setBusyUrl(null);
    }
  };

  // ===== TELA DE SENHA =====
  if (!unlocked) {
    return (
      <div className="min-h-screen w-full bg-[#F8FAFC] text-slate-900 font-sans antialiased flex items-center justify-center p-4">
        <style>{`
          html, body, #root { width: 100%; max-width: 100%; overflow-x: hidden; }
          body { margin: 0; }
          @media (max-width: 640px) {
            input, select, textarea { font-size: 16px !important; }
          }
        `}</style>

        <div className="bg-white border border-slate-200 rounded-3xl p-6 max-w-sm w-full space-y-4 shadow-sm text-center">
          <div className="w-12 h-12 bg-slate-900 text-white rounded-2xl flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>

          <div>
            <h1 className="text-base font-black text-slate-900">Central de Mídias</h1>
            <p className="text-xs text-slate-400 mt-1">
              Área do grupo • acesso com senha
            </p>
          </div>

          <form onSubmit={handleUnlock} className="space-y-3">
            <input
              type="password"
              placeholder="Digite a senha do grupo"
              autoFocus
              value={passInput}
              onChange={(e) => {
                setPassInput(e.target.value);
                if (passError) setPassError(false);
              }}
              className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-center text-sm font-bold tracking-widest outline-none focus:border-slate-900"
            />

            {passError && (
              <p className="text-xs font-bold text-red-600">Senha incorreta. Tente novamente.</p>
            )}

            <button
              type="submit"
              className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-xs transition"
            >
              Entrar
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ===== TELA DA CENTRAL DE MÍDIAS =====
  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-[#F8FAFC] text-slate-900 font-sans antialiased pb-16">
      <style>{`
        html, body, #root { width: 100%; max-width: 100%; overflow-x: hidden; }
        body { margin: 0; }
        @media (max-width: 640px) {
          input, select, textarea { font-size: 16px !important; }
        }
      `}</style>

      <header className="sticky top-0 z-30 w-full bg-white/95 backdrop-blur-md border-b border-slate-100 shadow-xs">
        <div className="max-w-2xl mx-auto px-4 py-3.5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="text-sm font-extrabold text-slate-900 tracking-tight leading-none">
              Central de Mídias
            </h1>
            <p className="text-[11px] font-semibold text-slate-500 mt-1 truncate">
              Fotos em alta para download
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[11px] font-bold text-slate-500 hidden sm:inline">
              {filtered.length} {filtered.length === 1 ? 'foto' : 'fotos'}
            </span>
            <button
              onClick={handleLock}
              className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition"
              title="Sair"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4 mt-4 space-y-3">
        <div className="relative">
          <Search className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar por nome do produto ou cor..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-2xl text-xs font-medium placeholder-slate-400 outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 shadow-2xs transition"
          />
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-14 text-xs font-semibold text-slate-400">
            <Loader2 className="w-4 h-4 animate-spin" />
            Carregando mídias...
          </div>
        ) : loadError ? (
          <div className="text-center py-14 bg-white border border-red-200 rounded-3xl p-6">
            <p className="text-xs font-bold text-red-600">{loadError}</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-14 bg-white border border-slate-200 rounded-3xl p-6 space-y-2">
            <ImageIcon className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-xs font-bold text-slate-700">Nenhuma foto encontrada</p>
          </div>
        ) : (
          <>
            <p className="text-[11px] font-bold text-slate-500 sm:hidden">
              {filtered.length} {filtered.length === 1 ? 'foto' : 'fotos'}
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {filtered.map((item, idx) => {
                const isBusy = busyUrl === item.url;
                return (
                  <div
                    key={`${item.url}-${idx}`}
                    className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-2xs flex flex-col"
                  >
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                      className="w-full aspect-square bg-slate-100 overflow-hidden flex items-center justify-center"
                      title="Ver em alta"
                    >
                      <img
                        src={item.url}
                        alt={`${item.productName} - ${item.label}`}
                        className="w-full h-full object-cover hover:scale-105 transition duration-300"
                      />
                    </a>

                    <div className="p-2.5 space-y-1.5 flex-1 flex flex-col">
                      <p className="text-[11px] font-extrabold text-slate-900 leading-tight line-clamp-2">
                        {item.productName}
                      </p>
                      <p className="text-[10px] font-semibold text-slate-400">
                        {item.label}
                      </p>

                      <button
                        onClick={() => handleDownload(item)}
                        disabled={isBusy}
                        className="mt-auto w-full py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white font-bold rounded-xl text-[11px] flex items-center justify-center gap-1.5 transition"
                      >
                        {isBusy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Download className="w-3.5 h-3.5" />
                        )}
                        {isBusy ? 'Baixando...' : 'Baixar'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
