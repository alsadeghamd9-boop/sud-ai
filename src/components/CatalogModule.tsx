import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownUp,
  Bot,
  Boxes,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Factory,
  FileText,
  Layers,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings,
  ShoppingCart,
  Sliders,
  Tag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import type { BootstrapData } from '../types';
import { LiquidWave, SegmentBlocks } from './BentoWidgets';
import { emitZapFlowSync, subscribeZapFlowSync } from '../lib/liveSync';

type CatSubTab = 'itens' | 'estoque' | 'fornecedores' | 'reposicao' | 'movimentacoes';
type DrawerMode =
  | null
  | 'product_form'
  | 'product_detail'
  | 'categories'
  | 'movement'
  | 'supplier_form'
  | 'link_supplier'
  | 'automation'
  | 'daily_report';

const TYPE_LABELS: Record<string, string> = {
  physical: 'منتج مادي',
  service: 'الخدمة',
  digital: 'الرقمي',
  raw_material: 'Insumo / Matéria-prima',
  composite: 'Produto composto',
  kit: 'Kit / Combo',
};

const UNIT_OPTIONS = [
  { value: 'un', label: 'un (وحدة)' },
  { value: 'kg', label: 'kg (كيلوغرام)' },
  { value: 'g', label: 'g (غرام)' },
  { value: 'mg', label: 'mg (ملّيغرام)' },
  { value: 't', label: 't (طن)' },
  { value: 'l', label: 'l (لتر)' },
  { value: 'ml', label: 'ml (ملّيلتر)' },
  { value: 'm', label: 'm (متر)' },
  { value: 'cm', label: 'cm (سنتيمتر)' },
  { value: 'm2', label: 'm² (متر مربع)' },
  { value: 'sc', label: 'sc (كيس)' },
  { value: 'cx', label: 'cx (صندوق)' },
  { value: 'pct', label: 'pct (عبوة)' },
  { value: 'hr', label: 'hr (ساعة)' },
  { value: 'srv', label: 'srv (خدمة)' },
];

const MOV_LABELS: Record<string, { label: string; tone: 'ok' | 'alerta' | 'warn' | 'muted' }> = {
  in: { label: 'إدخال', tone: 'ok' },
  out: { label: 'إخراج', tone: 'warn' },
  reserve: { label: 'حجز', tone: 'warn' },
  release: { label: 'تحرير', tone: 'muted' },
  consume: { label: 'استهلاك', tone: 'warn' },
  adjust: { label: 'تسوية', tone: 'muted' },
  loss: { label: 'تلف', tone: 'alerta' },
  return: { label: 'مرتجع', tone: 'ok' },
};

const fmtMoney = (v: number) =>
  Number(v || 0).toLocaleString('ar', { style: 'currency', currency: 'SDG', minimumFractionDigits: 2 });

const fmtDate = (iso?: string | null) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 16);
  return d.toLocaleString('ar', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
};

interface Props {
  bootstrapData: BootstrapData;
  reloadBootstrap: () => Promise<void>;
  toast: (msg: string) => void;
  openProposals: () => void;
  openConsult: (prompt: string) => void;
}

export function CatalogModule({ bootstrapData, reloadBootstrap, toast, openProposals, openConsult }: Props) {
  const [sub, setSub] = useState<CatSubTab>('itens');
  const [ov, setOv] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [drawer, setDrawer] = useState<DrawerMode>(null);

  // Filtros
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [catFilter, setCatFilter] = useState('all');
  const [movFilter, setMovFilter] = useState('all');

  // Seleção & edição
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<any>(null);
  const [showAdvancedForm, setShowAdvancedForm] = useState(false);

  // Form produto progressivo
  const [prodForm, setProdForm] = useState({
    name: '',
    item_type: 'physical',
    category: '',
    newCategoryInline: '',
    price: '',
    cost: '',
    unit: 'un',
    track_stock: true,
    stock: '0',
    min_stock: '5',
    lead_time_days: '2',
    supplier_id: '',
    sku: '',
    barcode: '',
    image_url: '',
    availability: 'available',
    description: '',
    pitch: '',
    variants: [] as { id?: string; name: string; sku: string; price: string; cost: string; stock: string }[],
    components: [] as { component_product_id: string; quantity: string; unit: string; waste_pct: string }[],
  });

  // Form categorias
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');

  // Form movimentação manual de estoque
  const [movForm, setMovForm] = useState({
    product_id: '',
    movement_type: 'in',
    quantity: '1',
    unit_cost: '',
    notes: '',
  });

  // Form fornecedor
  const [editingSupId, setEditingSupId] = useState<string | null>(null);
  const [supForm, setSupForm] = useState({
    name: '',
    phone: '',
    email: '',
    contact_name: '',
    category: 'Insumos',
    payment_terms: '',
    default_lead_time_days: '2',
    min_order_value: '0',
    authorized_auto_buy: false,
    availability_note: '',
    notes: '',
  });

  // Form vincular fornecedor a produto
  const [linkSupForm, setLinkSupForm] = useState({
    supplier_id: '',
    purchase_price: '',
    min_order_qty: '1',
    lead_time_days: '2',
    commercial_terms: '',
    availability_status: 'available',
    is_preferred: true,
  });

  // Form automação
  const [autoForm, setAutoForm] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  const loadAll = useCallback(async (propagate = false) => {
    try {
      const r = await fetch('/api/catalog/v3/overview');
      const out = await r.json();
      if (out.ok) {
        setOv(out);
        setAutoForm(out.settings);
        if (selectedProduct) {
          const refreshed = (out.products || []).find((p: any) => p.id === selectedProduct.id);
          if (refreshed) setSelectedProduct(refreshed);
        }
      }
      if (propagate) {
        await reloadBootstrap();
        emitZapFlowSync(['catalog', 'finance', 'kanban', 'dashboard']);
      }
    } catch {
      toast('تعذّر تحميل الكتالوج.');
    } finally {
      setLoading(false);
    }
  }, [reloadBootstrap, selectedProduct, toast]);

  useEffect(() => {
    loadAll(false);
  }, []);

  useEffect(() => {
    return subscribeZapFlowSync(({ domains }) => {
      if (domains.includes('all') || domains.includes('kanban') || domains.includes('orders') || domains.includes('finance')) {
        loadAll(false);
      }
    });
  }, [loadAll]);

  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawer(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawer]);

  const products: any[] = ov?.products || [];
  const categories: any[] = ov?.categories || [];
  const suppliers: any[] = ov?.suppliers || [];
  const restock = ov?.restock || { suggestions: [], bySupplier: [], totalItemsToRestock: 0, totalEstimatedBrl: 0 };
  const purchaseOrders: any[] = ov?.purchaseOrders || [];
  const movements: any[] = ov?.movements || [];
  const settings = ov?.settings || { allowNegativeStock: false, reserveOnPendingOrder: true };
  const dailyReport = ov?.dailyReport || null;
  const automationRuns: any[] = ov?.automationRuns || [];

  const controlledProducts = useMemo(() => products.filter((p) => p.track_stock === 1 && !['composite', 'kit'].includes(p.item_type)), [products]);
  const unlimitedProducts = useMemo(() => products.filter((p) => p.track_stock === 0 || ['service', 'digital'].includes(p.item_type)), [products]);
  const compositeProducts = useMemo(() => products.filter((p) => ['composite', 'kit'].includes(p.item_type)), [products]);
  const lowStockCount = useMemo(() => controlledProducts.filter((p) => p.is_low_stock).length, [controlledProducts]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (typeFilter !== 'all' && p.item_type !== typeFilter) return false;
      if (catFilter !== 'all' && p.category !== catFilter) return false;
      if (!q) return true;
      return (
        String(p.name || '').toLowerCase().includes(q) ||
        String(p.sku || '').toLowerCase().includes(q) ||
        String(p.barcode || '').toLowerCase().includes(q) ||
        String(p.category || '').toLowerCase().includes(q) ||
        String(p.description || '').toLowerCase().includes(q)
      );
    });
  }, [products, search, typeFilter, catFilter]);

  const filteredMovements = useMemo(
    () => movements.filter((m) => movFilter === 'all' || m.movement_type === movFilter),
    [movements, movFilter]
  );

  // Abre cadastro limpo ou preenchido para edição
  const openProductDrawer = (prod?: any) => {
    if (prod) {
      setEditingProductId(prod.id);
      setProdForm({
        name: prod.name || '',
        item_type: prod.item_type || 'physical',
        category: prod.category || categories[0]?.name || 'عام',
        newCategoryInline: '',
        price: String(prod.price ?? ''),
        cost: String(prod.cost ?? ''),
        unit: prod.unit || 'un',
        track_stock: Boolean(prod.track_stock),
        stock: String(prod.stock >= 0 ? prod.stock : 0),
        min_stock: String(prod.min_stock ?? 5),
        lead_time_days: String(prod.lead_time_days ?? 2),
        supplier_id: prod.supplier_id || '',
        sku: prod.sku || '',
        barcode: prod.barcode || '',
        image_url: prod.image_url || '',
        availability: prod.availability || 'available',
        description: prod.description || '',
        pitch: prod.pitch || '',
        variants: (prod.variants || []).map((v: any) => ({
          id: v.id,
          name: v.name || '',
          sku: v.sku || '',
          price: String(v.price ?? ''),
          cost: String(v.cost ?? ''),
          stock: String(v.stock ?? 0),
        })),
        components: (prod.components || []).map((c: any) => ({
          component_product_id: c.component_product_id,
          quantity: String(c.quantity ?? 1),
          unit: c.unit || c.component_unit || 'un',
          waste_pct: String(c.waste_pct ?? 0),
        })),
      });
    } else {
      setEditingProductId(null);
      setProdForm({
        name: '',
        item_type: 'physical',
        category: categories[0]?.name || 'عام',
        newCategoryInline: '',
        price: '',
        cost: '',
        unit: 'un',
        track_stock: true,
        stock: '0',
        min_stock: '5',
        lead_time_days: '2',
        supplier_id: '',
        sku: '',
        barcode: '',
        image_url: '',
        availability: 'available',
        description: '',
        pitch: '',
        variants: [],
        components: [],
      });
    }
    setShowAdvancedForm(false);
    setDrawer('product_form');
  };

  // Estimativa ao vivo de custo e margem no formulário
  const estimatedFormCost = useMemo(() => {
    if (['composite', 'kit'].includes(prodForm.item_type) && prodForm.components.length > 0) {
      let sum = 0;
      for (const line of prodForm.components) {
        const comp = products.find((p) => p.id === line.component_product_id);
        if (!comp) continue;
        let qty = Number(line.quantity || 0);
        const from = (line.unit || comp.unit || 'un').toLowerCase();
        const to = (comp.unit || 'un').toLowerCase();
        if (from === 'g' && to === 'kg') qty = qty / 1000;
        else if (from === 'kg' && to === 'g') qty = qty * 1000;
        else if (from === 'ml' && to === 'l') qty = qty / 1000;
        else if (from === 'l' && to === 'ml') qty = qty * 1000;
        else if (from === 'cm' && to === 'm') qty = qty / 100;
        else if (from === 'm' && to === 'cm') qty = qty * 100;
        const waste = 1 + Number(line.waste_pct || 0) / 100;
        sum += qty * waste * Number(comp.cost || 0);
      }
      return Math.round(sum * 100) / 100;
    }
    return Number(prodForm.cost || 0);
  }, [prodForm.item_type, prodForm.components, prodForm.cost, products]);

  const estimatedFormPrice = Number(prodForm.price || 0);
  const estimatedMarginPct =
    estimatedFormPrice > 0 ? Math.round(((estimatedFormPrice - estimatedFormCost) / estimatedFormPrice) * 1000) / 10 : null;

  const isServiceOrDigital = prodForm.item_type === 'service' || prodForm.item_type === 'digital';
  const isCompositeOrKit = prodForm.item_type === 'composite' || prodForm.item_type === 'kit';

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prodForm.name.trim()) return;
    setBusy(true);
    try {
      const chosenCategory = prodForm.newCategoryInline.trim() || prodForm.category || 'عام';
      const payload = {
        name: prodForm.name.trim(),
        item_type: prodForm.item_type,
        category: chosenCategory,
        price: Number(prodForm.price || 0),
        cost: isCompositeOrKit && prodForm.components.length > 0 ? estimatedFormCost : Number(prodForm.cost || 0),
        unit: prodForm.unit || 'un',
        track_stock: isServiceOrDigital || isCompositeOrKit ? false : prodForm.track_stock,
        stock: isServiceOrDigital || isCompositeOrKit ? -1 : Number(prodForm.stock || 0),
        min_stock: isServiceOrDigital || isCompositeOrKit ? 0 : Number(prodForm.min_stock || 0),
        lead_time_days: Number(prodForm.lead_time_days || 2),
        supplier_id: prodForm.supplier_id || null,
        sku: prodForm.sku.trim(),
        barcode: prodForm.barcode.trim(),
        image_url: prodForm.image_url.trim(),
        availability: prodForm.availability,
        description: prodForm.description.trim(),
        pitch: prodForm.pitch.trim(),
        variants: prodForm.variants
          .filter((v) => v.name.trim())
          .map((v) => ({
            id: v.id,
            name: v.name.trim(),
            sku: v.sku.trim(),
            price: Number(v.price || prodForm.price || 0),
            cost: Number(v.cost || prodForm.cost || 0),
            stock: Number(v.stock || 0),
            active: true,
          })),
        components: isCompositeOrKit
          ? prodForm.components
              .filter((c) => c.component_product_id && Number(c.quantity) > 0)
              .map((c) => ({
                component_product_id: c.component_product_id,
                quantity: Number(c.quantity),
                unit: c.unit,
                waste_pct: Number(c.waste_pct || 0),
              }))
          : [],
      };
      const url = editingProductId ? `/api/catalog/v3/products/${editingProductId}` : '/api/catalog/v3/products';
      const method = editingProductId ? 'PATCH' : 'POST';
      const r = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const out = await r.json();
      if (!r.ok || !out.ok) {
        toast(out.error || 'Erro ao salvar item.');
        return;
      }
      setDrawer(null);
      await loadAll(true);
      toast(editingProductId ? 'تم تحديث العنصر في الكتالوج.' : 'تم إنشاء العنصر في الكتالوج.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSettings = async (patch: Record<string, any>, msg = 'تم تحديث السياسة.') => {
    const r = await fetch('/api/catalog/v3/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    const out = await r.json();
    if (out.ok) {
      await loadAll(false);
      toast(msg);
    }
  };

  return (
    <div className="miolo trk" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* ================================================================ */}
      {/* CARDS DO TOPO — VISUAL PRESERVADO INTACTO CONFORME SOLICITADO    */}
      {/* ================================================================ */}
      <div className="bento-grid-3">
        {/* Catálogo 1: Itens ativos + Blocos de distribuição */}
        <article className="bento-card">
          <div className="bento-head">
            <div>
              <div className="bento-title">عناصر الكتالوج</div>
              <div className="bento-sub">المنتجات والخدمات</div>
            </div>
            <button className="bento-arrow" type="button" onClick={() => openProductDrawer()} aria-label="عنصر جديد">
              <Plus size={15} />
            </button>
          </div>
          <div className="bento-big">{products.length || bootstrapData.products.length}</div>
          <SegmentBlocks filled={Math.min(5, products.length || bootstrapData.products.length)} total={5} color="var(--azul-eletrico)" />
        </article>

        {/* Catálogo 2: Estoque vivo + Onda Líquida */}
        <article className="bento-card">
          <LiquidWave color={lowStockCount > 0 ? 'var(--alerta)' : 'var(--azul-eletrico)'} />
          <div className="bento-head">
            <div>
              <div className="bento-title">المخزون قيد المراقبة</div>
              <div className="bento-sub">{lowStockCount} عنصر في حالة تنبيه</div>
            </div>
            <span className={`selo ${lowStockCount > 0 ? 'selo-alerta' : 'selo-ok'}`}>
              {lowStockCount > 0 ? 'إعادة التوريد' : 'OK'}
            </span>
          </div>
          <div className="bento-big">{controlledProducts.length}</div>
          <div className="bento-meta-row">
            <div><span className="bento-meta-k">غير محدود</span><span className="bento-meta-v">{unlimitedProducts.length}</span></div>
            <div><span className="bento-meta-k">مراقب</span><span className="bento-meta-v">{controlledProducts.length}</span></div>
          </div>
        </article>

        {/* Catálogo 3: Propostas WhatsApp (dados reais) */}
        <article className="bento-card bento-dark-accent">
          <div className="bento-head">
            <div>
              <div className="bento-title">العروض المنشأة</div>
              <div className="bento-sub">
                {bootstrapData.unifiedMetrics?.proposals.sent ?? 0} مُرسل · {bootstrapData.unifiedMetrics?.proposals.accepted ?? 0} مقبول
              </div>
            </div>
            <button className="bento-arrow" type="button" onClick={openProposals} aria-label="فتح العروض">
              <FileText size={14} />
            </button>
          </div>
          <div className="bento-big">{bootstrapData.proposals.length}</div>
          <div className="bento-meta-row">
            <div><span className="bento-meta-k">المسودات</span><span className="bento-meta-v mono">{bootstrapData.unifiedMetrics?.proposals.draft ?? 0}</span></div>
            <div><span className="bento-meta-k">مفتوح</span><span className="bento-meta-v mono">{fmtMoney(bootstrapData.unifiedMetrics?.proposals.openValueBrl ?? 0)}</span></div>
          </div>
        </article>
      </div>

      {/* ================================================================ */}
      {/* SUB-ABAS LIMPAS DO CATÁLOGO 3.0                                  */}
      {/* ================================================================ */}
      <div className="trk-toolbar">
        <div className="segmentado" role="tablist" aria-label="أقسام الكتالوج">
          {(
            [
              ['itens', `المنتجات والخدمات (${products.length})`],
              ['estoque', `Estoque${lowStockCount ? ` (${lowStockCount})` : ''}`],
              ['fornecedores', `Fornecedores (${suppliers.length})`],
              ['reposicao', `المشتريات وإعادة التوريد${restock.totalItemsToRestock ? ` (${restock.totalItemsToRestock})` : ''}`],
              ['movimentacoes', 'الحركات'],
            ] as [CatSubTab, string][]
          ).map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={sub === id} className={sub === id ? 'active' : ''} onClick={() => setSub(id)}>
              {label}
            </button>
          ))}
        </div>

        <div className="trk-toolbar-right">
          <button type="button" className="btn" onClick={() => setDrawer('categories')}>
            <Tag size={14} /> الفئات ({categories.length})
          </button>
          <button type="button" className="btn" onClick={() => setDrawer('daily_report')}>
            <ClipboardList size={14} /> تقرير اليوم
          </button>
          <button type="button" className="btn btn-acao" onClick={() => openProductDrawer()}>
            <Plus size={15} /> عنصر جديد
          </button>
        </div>
      </div>

      {loading && !ov && <div className="fin-skeleton fin-skeleton-lg" />}

      {/* ================================================================ */}
      {/* SUB-ABA 1: PRODUTOS & SERVIÇOS (QUALQUER SEGMENTO / CATEGORIAS)  */}
      {/* ================================================================ */}
      {sub === 'itens' && ov && (
        <section className="trk-panel">
          <div className="trk-panel-head trk-jr-toolbar">
            <div className="cli-chips">
              {(
                [
                  ['all', 'الكل'],
                  ['physical', 'المادية'],
                  ['service', 'الخدمات'],
                  ['digital', 'Digitais'],
                  ['raw_material', 'Insumos'],
                  ['composite', 'Compostos'],
                  ['kit', 'Kits'],
                ] as [string, string][]
              ).map(([k, lbl]) => (
                <button key={k} type="button" className={`cli-chip ${typeFilter === k ? 'on' : ''}`} onClick={() => setTypeFilter(k)}>
                  {lbl}
                </button>
              ))}
            </div>

            <div className="trk-inline-actions">
              <label className="kb-search">
                <Search size={14} />
                <input
                  type="search"
                  placeholder="ابحث بالاسم أو SKU أو الرمز..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </label>
              <select className="trk-assign-select" aria-label="تصفية الفئة" value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
                <option value="all">جميع الفئات</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.name}>{c.name} ({c.itemsCount})</option>
                ))}
              </select>
              <button
                type="button"
                className="btn btn-quieto"
                onClick={() => openConsult('أي منتجات الكتالوج لها أعلى هامش، وأيها يُباع كثيراً بربحية منخفضة؟')}
              >
                <Bot size={13} /> تحليل الهوامش
              </button>
            </div>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="fin-empty-rich">
              <span className="fin-empty-ico"><Package size={20} /></span>
              <h4>لا يوجد عنصر في هذه التصفية</h4>
              <p>سجّل منتجات مادية أو خدمات أو مواد أولية أو منتجات مركّبة أو حِزم بفئات نشاطك.</p>
              <button type="button" className="btn btn-acao" onClick={() => openProductDrawer()}>
                <Plus size={14} /> تسجيل عنصر
              </button>
            </div>
          ) : (
            <div className="cat-grade">
              {filteredProducts.map((p) => {
                const cap = p.production_capacity;
                const stockText =
                  p.availability === 'paused'
                    ? 'متوقف مؤقتاً'
                    : cap
                      ? cap.unlimited
                        ? 'Sob demanda'
                        : `القابل للإنتاج: ${cap.producibleUnits}`
                      : !p.track_stock
                        ? TYPE_LABELS[p.item_type] || 'الخدمة'
                        : `Livre: ${p.available_stock} ${p.unit}`;
                const toneClass =
                  p.availability === 'paused'
                    ? 'selo-alerta'
                    : p.is_low_stock || (cap && !cap.unlimited && cap.producibleUnits === 0)
                      ? 'selo-alerta'
                      : !p.track_stock
                        ? 'selo-info'
                        : 'selo-ok';

                return (
                  <article key={p.id} className="cat-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <span className="selo selo-lilas">{p.category}</span>
                        <span className="cat-type-tag">{TYPE_LABELS[p.item_type] || p.item_type}</span>
                      </div>
                      <span className={`selo ${toneClass} mono`}>{stockText}</span>
                    </div>

                    {p.image_url && (
                      <div className="cat-thumb">
                        <img src={p.image_url} alt={p.name} width={320} height={110} />
                      </div>
                    )}

                    <strong style={{ fontSize: 15.5, lineHeight: 1.25 }}>{p.name}</strong>
                    {p.sku && <span className="mono" style={{ fontSize: 11, color: 'var(--tinta-3)' }}>SKU: {p.sku}</span>}
                    <p style={{ fontSize: 13, color: 'var(--tinta-2)', flex: 1, margin: 0 }}>
                      {p.description || 'لا يوجد وصف مسجّل.'}
                    </p>

                    <div className="cat-cost-row">
                      <span>التكلفة: <b className="mono">{fmtMoney(p.cost)}</b></span>
                      <span>الهامش: <b className="mono">{p.marginPct !== null ? `${p.marginPct}%` : '—'}</b></span>
                      {p.components?.length > 0 && <span>{p.components.length} مادة أولية</span>}
                      {p.variants?.length > 0 && <span>{p.variants.length} تنويعات</span>}
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingTop: 10, borderTop: '1px solid var(--linha)' }}>
                      <span className="mono" style={{ fontSize: 17, fontWeight: 800, color: 'var(--tinta-1)' }}>
                        {fmtMoney(p.price)}<small style={{ fontSize: 11, fontWeight: 500, color: 'var(--tinta-3)' }}>/{p.unit}</small>
                      </span>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          className="btn"
                          type="button"
                          style={{ minHeight: 32, padding: '4px 10px', fontSize: 12 }}
                          onClick={() => {
                            setSelectedProduct(p);
                            setDrawer('product_detail');
                          }}
                        >
                          التفاصيل
                        </button>
                        <button
                          className="btn btn-quieto"
                          type="button"
                          style={{ minHeight: 32, padding: '4px 8px' }}
                          aria-label={`Editar ${p.name}`}
                          onClick={() => openProductDrawer(p)}
                        >
                          <Pencil size={13} />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ================================================================ */}
      {/* SUB-ABA 2: ESTOQUE AUTOMATIZADO + CAPACIDADE DE PRODUÇÃO         */}
      {/* ================================================================ */}
      {sub === 'estoque' && ov && (
        <div className="fin-main-grid">
          <section className="trk-panel">
            <div className="trk-panel-head trk-jr-toolbar">
              <div>
                <h3>حالة المخزون</h3>
                <p>الرصيد الكلي والحجوزات في الطلبات المعلقة والمتاح الصافي للبيع أو الإنتاج.</p>
              </div>
              <div className="trk-inline-actions">
                <label className="trk-check-row" style={{ fontSize: 12 }}>
                  <input
                    type="checkbox"
                    checked={Boolean(settings.reserveOnPendingOrder)}
                    onChange={(e) => handleSaveSettings({ reserveOnPendingOrder: e.target.checked }, 'تم تحديث سياسة الحجز.')}
                  />
                  حجز في الطلبات المعلقة
                </label>
                <label className="trk-check-row" style={{ fontSize: 12 }}>
                  <input
                    type="checkbox"
                    checked={Boolean(settings.allowNegativeStock)}
                    onChange={(e) => handleSaveSettings({ allowNegativeStock: e.target.checked }, 'تم تحديث سياسة المخزون السالب.')}
                  />
                  السماح بمخزون سالب
                </label>
                <button
                  type="button"
                  className="btn btn-acao"
                  onClick={() => {
                    setMovForm({ product_id: controlledProducts[0]?.id || '', movement_type: 'in', quantity: '1', unit_cost: '', notes: '' });
                    setDrawer('movement');
                  }}
                >
                  <ArrowDownUp size={14} /> تحريك
                </button>
              </div>
            </div>

            {controlledProducts.length === 0 ? (
              <div className="fin-empty-rich">
                <h4>لا يوجد عنصر بمراقبة مخزون</h4>
                <p>سجّل منتجات مادية أو مواد أولية لمراقبة الإدخال والحجز والصرف وتنبيهات الحد الأدنى.</p>
              </div>
            ) : (
              <div className="trk-table-wrap">
                <table className="trk-tbl">
                  <thead>
                    <tr>
                      <th>العنصر</th>
                      <th>النوع</th>
                      <th className="r">الإجمالي</th>
                      <th className="r">محجوز</th>
                      <th className="r">متاح</th>
                      <th className="r">الحد الأدنى</th>
                      <th>الحالة</th>
                      <th className="r">الإجراء</th>
                    </tr>
                  </thead>
                  <tbody>
                    {controlledProducts.map((p) => (
                      <tr key={p.id} className="trk-tbl-row">
                        <td>
                          <strong>{p.name}</strong>
                          <div className="trk-tbl-sub">{p.category}{p.sku ? ` · ${p.sku}` : ''}</div>
                        </td>
                        <td className="trk-tbl-sub">{TYPE_LABELS[p.item_type] || p.item_type}</td>
                        <td className="r mono">{p.stock} {p.unit}</td>
                        <td className="r mono">{p.reserved_stock} {p.unit}</td>
                        <td className="r mono"><strong>{p.available_stock} {p.unit}</strong></td>
                        <td className="r mono">{p.min_stock} {p.unit}</td>
                        <td>
                          <span className={`fin-status-dot tone-${(p.available_stock ?? 0) <= 0 ? 'alerta' : p.is_low_stock ? 'warn' : 'ok'}`}>
                            {(p.available_stock ?? 0) <= 0 ? 'بدون مخزون' : p.is_low_stock ? 'تحت الحد الأدنى' : 'Normal'}
                          </span>
                        </td>
                        <td className="r">
                          <button
                            type="button"
                            className="btn"
                            style={{ minHeight: 28, padding: '2px 10px', fontSize: 12 }}
                            onClick={() => {
                              setMovForm({ product_id: p.id, movement_type: 'in', quantity: '1', unit_cost: String(p.cost || ''), notes: '' });
                              setDrawer('movement');
                            }}
                          >
                            تعديل
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="trk-panel">
            <div className="trk-panel-head">
              <div>
                <h3><Factory size={14} /> الإنتاج الممكن (المركّبات والحِزم)</h3>
                <p>يُحسب مباشرة على المواد المتاحة</p>
              </div>
            </div>
            {compositeProducts.length === 0 ? (
              <p className="cli-d-muted">لا يوجد منتج مركّب أو حزمة بوصفة مسجّلة بعد.</p>
            ) : (
              <div className="trk-flat-list">
                {compositeProducts.map((p) => {
                  const cap = p.production_capacity;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      className="fin-ops-row"
                      onClick={() => {
                        setSelectedProduct(p);
                        setDrawer('product_detail');
                      }}
                    >
                      <div>
                        <strong>{p.name}</strong>
                        <span>
                          {cap?.bottleneck
                            ? `Gargalo: ${cap.bottleneck.name} (${cap.bottleneck.available} ${cap.bottleneck.unit})`
                            : `${p.components?.length || 0} componente(s) · custo ${fmtMoney(p.cost)}`}
                        </span>
                      </div>
                      <b className="mono">{cap ? (cap.unlimited ? 'Ilimitado' : `${cap.producibleUnits} un.`) : 'بدون وصفة'}</b>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ================================================================ */}
      {/* SUB-ABA 3: FORNECEDORES UNIFICADOS (ZERO DUPLICAÇÃO FINANCEIRO)  */}
      {/* ================================================================ */}
      {sub === 'fornecedores' && ov && (
        <section className="trk-panel">
          <div className="trk-panel-head trk-jr-toolbar">
            <div>
              <h3>موردون مرتبطون بالمالية</h3>
              <p>قاعدة واحدة مشتركة مع المالية — اربط عدة موردين بالمنتج نفسه.</p>
            </div>
            <div className="trk-inline-actions">
              <button
                type="button"
                className="btn btn-quieto"
                onClick={() => openConsult('أي الموردين لديهم أفضل شروط تجارية مسجّلة في الكتالوج؟')}
              >
                <Bot size={13} /> مقارنة الشروط
              </button>
              <button
                type="button"
                className="btn btn-acao"
                onClick={() => {
                  setEditingSupId(null);
                  setSupForm({
                    name: '',
                    phone: '',
                    email: '',
                    contact_name: '',
                    category: 'Insumos',
                    payment_terms: '',
                    default_lead_time_days: '2',
                    min_order_value: '0',
                    authorized_auto_buy: false,
                    availability_note: '',
                    notes: '',
                  });
                  setDrawer('supplier_form');
                }}
              >
                <Plus size={14} /> مورد جديد
              </button>
            </div>
          </div>

          {suppliers.length === 0 ? (
            <div className="fin-empty-rich">
              <span className="fin-empty-ico"><Truck size={20} /></span>
              <h4>لا يوجد مورد مسجّل</h4>
              <p>سجّل مورديك بسعر الشراء والمدة والشروط لتفعيل إعادة التوريد الذكية.</p>
            </div>
          ) : (
            <div className="trk-table-wrap">
              <table className="trk-tbl">
                <thead>
                  <tr>
                    <th>المورد</th>
                    <th>جهة الاتصال</th>
                    <th>الشروط والمدة</th>
                    <th className="r">العناصر</th>
                    <th className="r">المشترى</th>
                    <th>شراء تلقائي</th>
                    <th className="r">الإجراء</th>
                  </tr>
                </thead>
                <tbody>
                  {suppliers.map((s) => (
                    <tr key={s.id} className="trk-tbl-row">
                      <td>
                        <strong>{s.name}</strong>
                        <div className="trk-tbl-sub">{s.category}{s.availability_note ? ` · ${s.availability_note}` : ''}</div>
                      </td>
                      <td className="mono" style={{ fontSize: 12.5 }}>
                        {s.phone}
                        {s.email && <div className="trk-tbl-sub">{s.email}</div>}
                      </td>
                      <td className="trk-tbl-sub">
                        المدة {s.default_lead_time_days}يوم · أدنى {fmtMoney(s.min_order_value || 0)}
                        {s.payment_terms && <div>{s.payment_terms}</div>}
                      </td>
                      <td className="r mono">{s.productsCount}</td>
                      <td className="r mono">{fmtMoney(s.totalPurchasedBrl || 0)}</td>
                      <td>
                        <span className={`fin-status-dot tone-${s.authorized_auto_buy ? 'ok' : 'muted'}`}>
                          {s.authorized_auto_buy ? 'Autorizado' : 'Manual'}
                        </span>
                      </td>
                      <td className="r">
                        <button
                          type="button"
                          className="btn btn-quieto"
                          onClick={() => {
                            setEditingSupId(s.id);
                            setSupForm({
                              name: s.name || '',
                              phone: s.phone || '',
                              email: s.email || '',
                              contact_name: s.contact_name || '',
                              category: s.category || 'Insumos',
                              payment_terms: s.payment_terms || '',
                              default_lead_time_days: String(s.default_lead_time_days ?? 2),
                              min_order_value: String(s.min_order_value ?? 0),
                              authorized_auto_buy: Boolean(s.authorized_auto_buy),
                              availability_note: s.availability_note || '',
                              notes: s.notes || '',
                            });
                            setDrawer('supplier_form');
                          }}
                        >
                          <Pencil size={13} /> Editar
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* ================================================================ */}
      {/* SUB-ABA 4: COMPRAS & REPOSIÇÃO INTELIGENTE + ROTINAS             */}
      {/* ================================================================ */}
      {sub === 'reposicao' && ov && (
        <div className="fin-main-grid">
          <section className="trk-panel">
            <div className="trk-panel-head trk-jr-toolbar">
              <div>
                <h3>اقتراحات إعادة التوريد الذكية</h3>
                <p>
                  يراعي الرصيد المتاح والحد الأدنى والحجوزات المعلقة واستهلاك آخر 14 يوماً ومدة التوريد والمشتريات الجارية.
                </p>
              </div>
              <div className="trk-inline-actions">
                <button type="button" className="btn" onClick={() => setDrawer('automation')}>
                  <Settings size={14} /> الروتين والحدود
                </button>
                <button
                  type="button"
                  className="btn btn-quieto"
                  onClick={() => openConsult('ماذا أحتاج أن أشتري غداً، وأي المواد ستنتهي أولاً؟')}
                >
                  <Bot size={13} /> اسأل الاستعلام
                </button>
              </div>
            </div>

            {restock.bySupplier.length === 0 ? (
              <div className="fin-empty-rich">
                <span className="fin-empty-ico"><CheckCircle2 size={20} /></span>
                <h4>المخزون كافٍ</h4>
                <p>لا يحتاج أي عنصر أو مادة إلى إعادة توريد الآن حسب الحد الأدنى والاستهلاك الأخير.</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {restock.bySupplier.map((grp: any) => (
                  <div key={grp.supplierId || 'none'} className="cat-restock-group">
                    <div className="cat-restock-head">
                      <div>
                        <strong>{grp.supplierName}</strong>
                        <span className="trk-tbl-sub">
                          {grp.items.length} عنصر · تقدير {fmtMoney(grp.estimatedTotalBrl)}
                        </span>
                      </div>
                      {grp.supplierId ? (
                        <button
                          type="button"
                          className="btn btn-acao"
                          disabled={busy}
                          onClick={async () => {
                            setBusy(true);
                            try {
                              const r = await fetch('/api/catalog/v3/purchase-orders', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                  supplier_id: grp.supplierId,
                                  items: grp.items.map((it: any) => ({
                                    product_id: it.productId,
                                    quantity: it.suggestedQty,
                                    unit: it.unit,
                                    unit_cost: it.unitCost,
                                  })),
                                  notes: 'طلب مجمّع من إعادة التوريد الذكية',
                                }),
                              });
                              const out = await r.json();
                              if (out.ok) {
                                await loadAll(true);
                                toast(`أُنشئ طلب شراء لـ ${grp.supplierName}.`);
                              } else {
                                toast(out.error || 'خطأ في إنشاء طلب الشراء.');
                              }
                            } finally {
                              setBusy(false);
                            }
                          }}
                        >
                          <ShoppingCart size={13} /> إنشاء طلب شراء
                        </button>
                      ) : (
                        <span className="trk-tbl-sub">اربط مورداً بالعنصر لإنشاء طلب شراء</span>
                      )}
                    </div>

                    <div className="trk-table-wrap">
                      <table className="trk-tbl">
                        <thead>
                          <tr>
                            <th>العنصر</th>
                            <th className="r">متاح / أدنى</th>
                            <th className="r">التغطية</th>
                            <th className="r">المقترح</th>
                            <th className="r">التقدير</th>
                          </tr>
                        </thead>
                        <tbody>
                          {grp.items.map((it: any) => (
                            <tr key={it.productId} className="trk-tbl-row">
                              <td>
                                <strong>{it.productName}</strong>
                                <div className="trk-tbl-sub">{it.reason}</div>
                              </td>
                              <td className="r mono">{it.available} / {it.minStock} {it.unit}</td>
                              <td className="r mono">{it.daysOfCover !== null ? `${it.daysOfCover}d` : 'بدون سجل'}</td>
                              <td className="r mono"><strong>{it.suggestedQty} {it.unit}</strong></td>
                              <td className="r mono">{fmtMoney(it.estimatedTotalBrl)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="trk-panel">
            <div className="trk-panel-head">
              <div>
                <h3>طلبات الشراء ({purchaseOrders.length})</h3>
                <p>أرسل إلى المورد وأدخل المخزون والمالية دون تكرار المصروف.</p>
              </div>
            </div>
            {purchaseOrders.length === 0 ? (
              <p className="cli-d-muted">لم يُنشأ طلب شراء بعد.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {purchaseOrders.map((po) => (
                  <div key={po.id} className="cat-po-card">
                    <div className="cat-po-top">
                      <div>
                        <strong>{po.supplier_name}</strong>
                        <span className="trk-tbl-sub">
                          #{po.id.slice(-6)} · {po.items.length} عنصر · {fmtDate(po.created_at)}
                        </span>
                      </div>
                      <span
                        className={`fin-status-dot tone-${
                          po.status === 'received' ? 'ok' : po.status === 'canceled' ? 'alerta' : 'warn'
                        }`}
                      >
                        {po.status === 'draft' ? 'مسودة' : po.status === 'sent' ? 'Enviado' : po.status === 'received' ? 'مُستلم' : 'ملغى'}
                      </span>
                    </div>
                    <div className="trk-tbl-sub">
                      {po.items.map((i: any) => `${i.quantity} ${i.unit} ${i.product_name}`).join(' · ')}
                    </div>
                    <div className="cat-po-foot">
                      <strong className="mono">{fmtMoney(po.total_amount)}</strong>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {['draft', 'approved'].includes(po.status) && (
                          <button
                            type="button"
                            className="btn"
                            style={{ minHeight: 28, padding: '2px 8px', fontSize: 12 }}
                            onClick={async () => {
                              const r = await fetch(`/api/catalog/v3/purchase-orders/${po.id}/send`, { method: 'POST' });
                              const out = await r.json();
                              await loadAll(false);
                              toast(out.sentViaWhatsApp ? 'أُرسل الطلب إلى المورد في WhatsApp!' : 'عُلّم الطلب كمرسل (WhatsApp غير متصل).');
                            }}
                          >
                            <Send size={12} /> Enviar
                          </button>
                        )}
                        {['draft', 'approved', 'sent'].includes(po.status) && (
                          <button
                            type="button"
                            className="btn btn-acao"
                            style={{ minHeight: 28, padding: '2px 8px', fontSize: 12 }}
                            onClick={async () => {
                              const r = await fetch(`/api/catalog/v3/purchase-orders/${po.id}/receive`, {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ markPaid: false }),
                              });
                              const out = await r.json();
                              if (out.ok) {
                                await loadAll(true);
                                toast('تم استلام البضاعة: حُدّث المخزون وسُجّل الالتزام في المالية.');
                              } else {
                                toast(out.error || 'خطأ في استلام الطلب.');
                              }
                            }}
                          >
                            <CheckCircle2 size={12} /> استلام
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ================================================================ */}
      {/* SUB-ABA 5: MOVIMENTAÇÕES DE ESTOQUE                              */}
      {/* ================================================================ */}
      {sub === 'movimentacoes' && ov && (
        <section className="trk-panel">
          <div className="trk-panel-head trk-jr-toolbar">
            <div className="cli-chips">
              {(
                [
                  ['all', 'الكل'],
                  ['in', 'Entradas'],
                  ['out', 'المصروفات'],
                  ['reserve', 'Reservas'],
                  ['consume', 'Consumo insumos'],
                  ['loss', 'Perdas'],
                  ['return', 'المرتجعات'],
                ] as [string, string][]
              ).map(([k, lbl]) => (
                <button key={k} type="button" className={`cli-chip ${movFilter === k ? 'on' : ''}`} onClick={() => setMovFilter(k)}>
                  {lbl}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="btn btn-acao"
              onClick={() => {
                setMovForm({ product_id: controlledProducts[0]?.id || '', movement_type: 'in', quantity: '1', unit_cost: '', notes: '' });
                setDrawer('movement');
              }}
            >
              <Plus size={14} /> حركة جديدة
            </button>
          </div>

          {filteredMovements.length === 0 ? (
            <p className="cli-d-muted">لا توجد حركات مسجّلة في هذه الفترة.</p>
          ) : (
            <div className="trk-table-wrap">
              <table className="trk-tbl">
                <thead>
                  <tr>
                    <th>التاريخ</th>
                    <th>العنصر</th>
                    <th>النوع</th>
                    <th className="r">الكمية</th>
                    <th className="r">الرصيد قبل → بعد</th>
                    <th>ملاحظة</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMovements.map((m) => {
                    const meta = MOV_LABELS[m.movement_type] || { label: m.movement_type, tone: 'muted' as const };
                    return (
                      <tr key={m.id} className="trk-tbl-row">
                        <td className="mono" style={{ whiteSpace: 'nowrap' }}>{fmtDate(m.created_at)}</td>
                        <td><strong>{m.product_name}</strong></td>
                        <td><span className={`fin-status-dot tone-${meta.tone}`}>{meta.label}</span></td>
                        <td className="r mono">{m.quantity} {m.unit}</td>
                        <td className="r mono">{m.stock_before} → <strong>{m.stock_after}</strong></td>
                        <td className="trk-tbl-sub">{m.notes || m.reference_type}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* ================================================================ */}
      {/* DRAWERS CONTEXTUAIS                                              */}
      {/* ================================================================ */}

      {/* Drawer 1: Cadastro / Edição Progressiva de Produto ou Serviço */}
      {drawer === 'product_form' && (
        <aside className="proposal-drawer-backdrop" role="dialog" aria-modal="true" aria-label="تسجيل عنصر" onClick={() => setDrawer(null)}>
          <section className="proposal-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="proposal-drawer-head">
              <div>
                <span className="proposal-kicker">الكتالوج الشامل</span>
                <h3>{editingProductId ? 'تعديل العنصر' : 'منتج أو خدمة جديدة'}</h3>
              </div>
              <button type="button" className="btn btn-quieto" aria-label="إغلاق" onClick={() => setDrawer(null)}>
                <X size={16} />
              </button>
            </div>

            <form className="proposal-fields" onSubmit={handleSaveProduct}>
              <div className="sys-form-grid">
                <label>
                  نوع العنصر
                  <select
                    value={prodForm.item_type}
                    onChange={(e) => {
                      const t = e.target.value;
                      setProdForm((f) => ({
                        ...f,
                        item_type: t,
                        track_stock: ['physical', 'raw_material'].includes(t),
                        unit: t === 'service' ? 'srv' : f.unit === 'srv' ? 'un' : f.unit,
                      }));
                    }}
                  >
                    <option value="physical">منتج مادي</option>
                    <option value="service">خدمة (بدون مخزون)</option>
                    <option value="الرقمي">منتج رقمي (بدون مخزون)</option>
                    <option value="raw_material">مادة أولية / مستلزم</option>
                    <option value="composite">منتج مركّب (بوصفة)</option>
                    <option value="kit">حزمة / مجموعة</option>
                  </select>
                </label>

                <label>
                  وحدة القياس
                  <select value={prodForm.unit} onChange={(e) => setProdForm({ ...prodForm, unit: e.target.value })}>
                    {UNIT_OPTIONS.map((u) => (
                      <option key={u.value} value={u.value}>{u.label}</option>
                    ))}
                  </select>
                </label>
              </div>

              <label>
                اسم العنصر
                <input required value={prodForm.name} onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })} placeholder="مثال: كيس سماد 20 كغ، استشارة، برغر يدوي..." />
              </label>

              <div className="sys-form-grid">
                <label>
                  الفئة
                  <select value={prodForm.category} onChange={(e) => setProdForm({ ...prodForm, category: e.target.value })}>
                    {categories.map((c) => (
                      <option key={c.id} value={c.name}>{c.name}</option>
                    ))}
                    <option value="عام">عام</option>
                  </select>
                </label>
                <label>
                  أو أنشئ فئة جديدة الآن
                  <input
                    value={prodForm.newCategoryInline}
                    onChange={(e) => setProdForm({ ...prodForm, newCategoryInline: e.target.value })}
                    placeholder="مثال: أسمدة، مجموعات، باقات..."
                  />
                </label>
              </div>

              <div className="sys-form-grid">
                <label>
                  سعر البيع (ج.س)
                  <input required type="number" min="0" step="0.01" className="mono" value={prodForm.price} onChange={(e) => setProdForm({ ...prodForm, price: e.target.value })} />
                </label>
                <label>
                  تكلفة الوحدة (ج.س) {isCompositeOrKit && prodForm.components.length > 0 ? '(calculado)' : ''}
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="mono"
                    disabled={isCompositeOrKit && prodForm.components.length > 0}
                    value={isCompositeOrKit && prodForm.components.length > 0 ? String(estimatedFormCost) : prodForm.cost}
                    onChange={(e) => setProdForm({ ...prodForm, cost: e.target.value })}
                  />
                </label>
              </div>

              <div className="cat-margin-preview">
                <span>الهامش التقديري:</span>
                <strong className="mono">
                  {estimatedMarginPct !== null
                    ? `${estimatedMarginPct}% (${fmtMoney(estimatedFormPrice - estimatedFormCost)})`
                    : 'أدخل سعر البيع'}
                </strong>
              </div>

              {/* Campos de estoque SOMENTE para físicos e insumos (nunca obriga serviços!) */}
              {!isServiceOrDigital && !isCompositeOrKit && (
                <>
                  <div className="sys-form-grid">
                    <label>
                      المخزون الحالي ({prodForm.unit})
                      <input type="number" step="0.01" className="mono" value={prodForm.stock} onChange={(e) => setProdForm({ ...prodForm, stock: e.target.value })} />
                    </label>
                    <label>
                      الحد الأدنى لتنبيه المخزون
                      <input type="number" min="0" step="0.01" className="mono" value={prodForm.min_stock} onChange={(e) => setProdForm({ ...prodForm, min_stock: e.target.value })} />
                    </label>
                  </div>
                  <div className="sys-form-grid">
                    <label>
                      المورد الرئيسي
                      <select value={prodForm.supplier_id} onChange={(e) => setProdForm({ ...prodForm, supplier_id: e.target.value })}>
                        <option value="">اختياري</option>
                        {suppliers.map((s) => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      مدة إعادة التوريد (أيام)
                      <input type="number" min="0" className="mono" value={prodForm.lead_time_days} onChange={(e) => setProdForm({ ...prodForm, lead_time_days: e.target.value })} />
                    </label>
                  </div>
                </>
              )}

              {/* Editor de Composição / Ficha Técnica para Compostos e Kits */}
              {isCompositeOrKit && (
                <div className="cat-comp-box">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h4 className="fin-subhead" style={{ margin: 0 }}><Layers size={12} /> التركيب / الوصفة</h4>
                    <button
                      type="button"
                      className="btn btn-quieto"
                      onClick={() =>
                        setProdForm((f) => ({
                          ...f,
                          components: [
                            ...f.components,
                            { component_product_id: products.find((p) => p.id !== editingProductId)?.id || '', quantity: '1', unit: 'un', waste_pct: '0' },
                          ],
                        }))
                      }
                    >
                      <Plus size={12} /> المادة الأولية
                    </button>
                  </div>
                  {prodForm.components.length === 0 ? (
                    <p className="cli-d-muted" style={{ margin: 0 }}>
                      أضف المواد أو العناصر التي يتكوّن منها المنتج (يدعم تحويل kg↔g وl↔ml وm↔cm).
                    </p>
                  ) : (
                    prodForm.components.map((line, idx) => (
                      <div key={idx} className="cat-comp-row">
                        <select
                          value={line.component_product_id}
                          onChange={(e) => {
                            const cid = e.target.value;
                            const comp = products.find((p) => p.id === cid);
                            setProdForm((f) => ({
                              ...f,
                              components: f.components.map((c, i) => (i === idx ? { ...c, component_product_id: cid, unit: comp?.unit || c.unit } : c)),
                            }));
                          }}
                        >
                          <option value="">مادة أولية...</option>
                          {products
                            .filter((p) => p.id !== editingProductId)
                            .map((p) => (
                              <option key={p.id} value={p.id}>{p.name} ({p.unit})</option>
                            ))}
                        </select>
                        <input
                          type="number"
                          step="0.001"
                          min="0.001"
                          className="mono"
                          placeholder="الكمية"
                          value={line.quantity}
                          onChange={(e) =>
                            setProdForm((f) => ({
                              ...f,
                              components: f.components.map((c, i) => (i === idx ? { ...c, quantity: e.target.value } : c)),
                            }))
                          }
                        />
                        <select
                          value={line.unit}
                          onChange={(e) =>
                            setProdForm((f) => ({
                              ...f,
                              components: f.components.map((c, i) => (i === idx ? { ...c, unit: e.target.value } : c)),
                            }))
                          }
                        >
                          {UNIT_OPTIONS.map((u) => <option key={u.value} value={u.value}>{u.value}</option>)}
                        </select>
                        <button
                          type="button"
                          className="lead-btn"
                          aria-label="إزالة المكوّن"
                          onClick={() => setProdForm((f) => ({ ...f, components: f.components.filter((_, i) => i !== idx) }))}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              )}

              <label>
                الوصف التجاري (يستخدمه الوكلاء في WhatsApp)
                <textarea rows={2} value={prodForm.description} onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })} placeholder="لأي شريحة عملاء يناسب هذا العنصر..." />
              </label>

              <button type="button" className="btn btn-quieto" onClick={() => setShowAdvancedForm((v) => !v)}>
                {showAdvancedForm ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                {showAdvancedForm ? 'إخفاء الخيارات المتقدمة' : 'خيارات متقدمة (SKU، الباركود، الصورة، التنويعات)'}
              </button>

              {showAdvancedForm && (
                <>
                  <div className="sys-form-grid">
                    <label>
                      SKU
                      <input className="mono" value={prodForm.sku} onChange={(e) => setProdForm({ ...prodForm, sku: e.target.value })} placeholder="Ex.: EST-20KG" />
                    </label>
                    <label>
                      الباركود (EAN)
                      <input className="mono" value={prodForm.barcode} onChange={(e) => setProdForm({ ...prodForm, barcode: e.target.value })} placeholder="789..." />
                    </label>
                  </div>
                  <div className="sys-form-grid">
                    <label>
                      رابط الصورة (اختياري)
                      <input value={prodForm.image_url} onChange={(e) => setProdForm({ ...prodForm, image_url: e.target.value })} placeholder="https://..." />
                    </label>
                    <label>
                      التوفر
                      <select value={prodForm.availability} onChange={(e) => setProdForm({ ...prodForm, availability: e.target.value })}>
                        <option value="available">متاح</option>
                        <option value="on_demand">بالطلب</option>
                        <option value="out_of_stock">نفد</option>
                        <option value="paused">متوقف مؤقتاً</option>
                      </select>
                    </label>
                  </div>
                  <div className="cat-comp-box">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <h4 className="fin-subhead" style={{ margin: 0 }}>التنويعات (الحجم، الطعم، الباقة، السعة...)</h4>
                      <button
                        type="button"
                        className="btn btn-quieto"
                        onClick={() =>
                          setProdForm((f) => ({
                            ...f,
                            variants: [...f.variants, { name: '', sku: '', price: f.price, cost: f.cost, stock: '0' }],
                          }))
                        }
                      >
                        <Plus size={12} /> تنويع
                      </button>
                    </div>
                    {prodForm.variants.map((v, idx) => (
                      <div key={idx} className="cat-comp-row">
                        <input
                          placeholder="الاسم (مثال: 50kg / G)"
                          value={v.name}
                          onChange={(e) => setProdForm((f) => ({ ...f, variants: f.variants.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)) }))}
                        />
                        <input
                          type="number"
                          step="0.01"
                          className="mono"
                          placeholder="السعر"
                          value={v.price}
                          onChange={(e) => setProdForm((f) => ({ ...f, variants: f.variants.map((x, i) => (i === idx ? { ...x, price: e.target.value } : x)) }))}
                        />
                        <input
                          placeholder="SKU"
                          className="mono"
                          value={v.sku}
                          onChange={(e) => setProdForm((f) => ({ ...f, variants: f.variants.map((x, i) => (i === idx ? { ...x, sku: e.target.value } : x)) }))}
                        />
                        <button
                          type="button"
                          className="lead-btn"
                          onClick={() => setProdForm((f) => ({ ...f, variants: f.variants.filter((_, i) => i !== idx) }))}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                </>
              )}

              <div className="proposal-drawer-actions">
                <button type="button" className="btn" onClick={() => setDrawer(null)}>Cancelar</button>
                <button type="submit" className="btn btn-acao" disabled={busy}>
                  {busy ? 'Salvando...' : editingProductId ? 'حفظ التغييرات' : 'Criar item'}
                </button>
              </div>
            </form>
          </section>
        </aside>
      )}

      {/* Drawer 2: Detalhes do Produto (Composição, Capacidade, Múltiplos Fornecedores) */}
      {drawer === 'product_detail' && selectedProduct && (
        <aside className="proposal-drawer-backdrop" role="dialog" aria-modal="true" aria-label="تفاصيل العنصر" onClick={() => setDrawer(null)}>
          <section className="proposal-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="proposal-drawer-head">
              <div>
                <span className="proposal-kicker">{TYPE_LABELS[selectedProduct.item_type]} · {selectedProduct.category}</span>
                <h3>{selectedProduct.name}</h3>
              </div>
              <button type="button" className="btn btn-quieto" aria-label="إغلاق" onClick={() => setDrawer(null)}>
                <X size={16} />
              </button>
            </div>

            <div className="proposal-fields">
              <ul className="trk-cov-list">
                <li><span>سعر البيع</span><strong className="mono">{fmtMoney(selectedProduct.price)} / {selectedProduct.unit}</strong></li>
                <li><span>تكلفة الوحدة</span><strong className="mono">{fmtMoney(selectedProduct.cost)}</strong></li>
                <li><span>الهامش التقديري</span><strong className="mono">{selectedProduct.marginPct !== null ? `${selectedProduct.marginPct}% (${fmtMoney(selectedProduct.marginBrl)})` : '—'}</strong></li>
                {selectedProduct.track_stock === 1 && (
                  <>
                    <li><span>رصيد المخزون</span><strong className="mono">{selectedProduct.stock} {selectedProduct.unit} (محجوز {selectedProduct.reserved_stock})</strong></li>
                    <li><span>المتاح الصافي</span><strong className="mono">{selectedProduct.available_stock} {selectedProduct.unit} · الحد الأدنى {selectedProduct.min_stock}</strong></li>
                  </>
                )}
                {selectedProduct.production_capacity && (
                  <li>
                    <span>طاقة الإنتاج الآن</span>
                    <strong className="mono">
                      {selectedProduct.production_capacity.unlimited
                        ? 'Ilimitada'
                        : `${selectedProduct.production_capacity.producibleUnits} un.`}
                    </strong>
                  </li>
                )}
              </ul>

              {selectedProduct.components?.length > 0 && (
                <>
                  <h4 className="fin-subhead">الوصفة / التركيب</h4>
                  <ul className="trk-cov-list">
                    {selectedProduct.components.map((c: any) => (
                      <li key={c.id}>
                        <span>{c.component_name} ({c.quantity} {c.unit})</span>
                        <strong className="mono">{fmtMoney(c.line_cost)} · متاح {c.component_available} {c.component_unit}</strong>
                      </li>
                    ))}
                  </ul>
                </>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h4 className="fin-subhead" style={{ margin: 0 }}>الموردون المرتبطون ({selectedProduct.suppliers?.length || 0})</h4>
                <button
                  type="button"
                  className="btn btn-quieto"
                  onClick={() => {
                    setLinkSupForm({
                      supplier_id: suppliers[0]?.id || '',
                      purchase_price: String(selectedProduct.cost || ''),
                      min_order_qty: '1',
                      lead_time_days: String(selectedProduct.lead_time_days || 2),
                      commercial_terms: '',
                      availability_status: 'available',
                      is_preferred: (selectedProduct.suppliers?.length || 0) === 0,
                    });
                    setDrawer('link_supplier');
                  }}
                >
                  <Plus size={12} /> ربط مورد
                </button>
              </div>
              {(selectedProduct.suppliers || []).length === 0 ? (
                <p className="cli-d-muted">لا يوجد مورد مرتبط بجدول شراء.</p>
              ) : (
                <ul className="trk-cov-list">
                  {selectedProduct.suppliers.map((ps: any) => (
                    <li key={ps.id}>
                      <span>
                        {ps.supplier_name} {ps.is_preferred ? '(Preferido)' : ''} · المدة {ps.lead_time_days}يوم · أدنى {ps.min_order_qty}
                      </span>
                      <strong className="mono">{fmtMoney(ps.purchase_price)}</strong>
                    </li>
                  ))}
                </ul>
              )}

              <div className="proposal-drawer-actions">
                <button type="button" className="btn btn-acao" onClick={() => openProductDrawer(selectedProduct)}>
                  <Pencil size={13} /> تعديل العنصر
                </button>
                <button
                  type="button"
                  className="btn btn-quieto"
                  onClick={async () => {
                    await fetch(`/api/products/${selectedProduct.id}`, { method: 'DELETE' });
                    setDrawer(null);
                    setSelectedProduct(null);
                    await loadAll(true);
                    toast('تمت إزالة العنصر من الكتالوج.');
                  }}
                >
                  <Trash2 size={13} /> إزالة
                </button>
              </div>
            </div>
          </section>
        </aside>
      )}

      {/* Drawer 3: Categorias Livres do Usuário */}
      {drawer === 'categories' && (
        <aside className="proposal-drawer-backdrop" role="dialog" aria-modal="true" aria-label="إدارة الفئات" onClick={() => setDrawer(null)}>
          <section className="proposal-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="proposal-drawer-head">
              <div>
                <span className="proposal-kicker">كتالوج قابل للتخصيص</span>
                <h3>فئاتك</h3>
              </div>
              <button type="button" className="btn btn-quieto" aria-label="إغلاق" onClick={() => setDrawer(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="proposal-fields">
              <form
                style={{ display: 'flex', gap: 8 }}
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newCatName.trim()) return;
                  const r = await fetch('/api/catalog/v3/categories', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name: newCatName.trim(), description: newCatDesc.trim() }),
                  });
                  const out = await r.json();
                  if (out.ok) {
                    setNewCatName('');
                    setNewCatDesc('');
                    await loadAll(false);
                    toast('تم إنشاء الفئة.');
                  } else {
                    toast(out.error || 'Erro ao criar categoria.');
                  }
                }}
              >
                <input
                  className="input"
                  style={{ flex: 1 }}
                  placeholder="فئة جديدة (أي قطاع...)"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                />
                <button type="submit" className="btn btn-acao"><Plus size={14} /> إنشاء</button>
              </form>

              <div className="trk-flat-list">
                {categories.map((c) => (
                  <div key={c.id} className="trk-flat-item">
                    <div className="trk-flat-main">
                      <strong>{c.name}</strong>
                      <span>{c.itemsCount} عنصر</span>
                    </div>
                    <button
                      type="button"
                      className="lead-btn"
                      title="إزالة فئة فارغة"
                      onClick={async () => {
                        const r = await fetch(`/api/catalog/v3/categories/${c.id}`, { method: 'DELETE' });
                        const out = await r.json();
                        if (!r.ok) {
                          toast(out.error || 'تعذّرت الإزالة.');
                        } else {
                          await loadAll(false);
                          toast('تمت إزالة الفئة.');
                        }
                      }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </aside>
      )}

      {/* Drawer 4: Movimentação Manual de Estoque */}
      {drawer === 'movement' && (
        <aside className="proposal-drawer-backdrop" role="dialog" aria-modal="true" aria-label="تحريك المخزون" onClick={() => setDrawer(null)}>
          <section className="proposal-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="proposal-drawer-head">
              <div>
                <span className="proposal-kicker">المخزون</span>
                <h3>تسجيل حركة</h3>
              </div>
              <button type="button" className="btn btn-quieto" aria-label="إغلاق" onClick={() => setDrawer(null)}>
                <X size={16} />
              </button>
            </div>
            <form
              className="proposal-fields"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!movForm.product_id) return;
                const r = await fetch('/api/catalog/v3/movements', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    product_id: movForm.product_id,
                    movement_type: movForm.movement_type,
                    quantity: Number(movForm.quantity || 0),
                    unit_cost: movForm.unit_cost !== '' ? Number(movForm.unit_cost) : undefined,
                    notes: movForm.notes,
                  }),
                });
                const out = await r.json();
                if (!r.ok || !out.ok) {
                  toast(out.error || 'Erro ao movimentar estoque.');
                  return;
                }
                setDrawer(null);
                await loadAll(true);
                toast('تم تسجيل حركة المخزون.');
              }}
            >
              <label>
                العنصر
                <select required value={movForm.product_id} onChange={(e) => setMovForm({ ...movForm, product_id: e.target.value })}>
                  <option value="">اختر...</option>
                  {controlledProducts.map((p) => (
                    <option key={p.id} value={p.id}>{p.name} (متاح {p.available_stock} {p.unit})</option>
                  ))}
                </select>
              </label>
              <div className="sys-form-grid">
                <label>
                  العملية
                  <select value={movForm.movement_type} onChange={(e) => setMovForm({ ...movForm, movement_type: e.target.value })}>
                    <option value="in">إدخال (شراء / توريد)</option>
                    <option value="out">إخراج يدوي</option>
                    <option value="adjust">تسوية (تحديد الرصيد الفعلي)</option>
                    <option value="loss">تلف / عيب / انتهاء صلاحية</option>
                    <option value="return">مرتجع إلى المخزون</option>
                  </select>
                </label>
                <label>
                  {movForm.movement_type === 'adjust' ? 'رصيد فعلي جديد' : 'Quantidade'}
                  <input required type="number" step="0.01" min={movForm.movement_type === 'adjust' ? '0' : '0.01'} className="mono" value={movForm.quantity} onChange={(e) => setMovForm({ ...movForm, quantity: e.target.value })} />
                </label>
              </div>
              <label>
                ملاحظة
                <input value={movForm.notes} onChange={(e) => setMovForm({ ...movForm, notes: e.target.value })} placeholder="السبب أو رقم الفاتورة أو المستند..." />
              </label>
              <div className="proposal-drawer-actions">
                <button type="button" className="btn" onClick={() => setDrawer(null)}>Cancelar</button>
                <button type="submit" className="btn btn-acao">تأكيد الحركة</button>
              </div>
            </form>
          </section>
        </aside>
      )}

      {/* Drawer 5: Fornecedor (Criar / Editar) */}
      {drawer === 'supplier_form' && (
        <aside className="proposal-drawer-backdrop" role="dialog" aria-modal="true" aria-label="المورد" onClick={() => setDrawer(null)}>
          <section className="proposal-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="proposal-drawer-head">
              <div>
                <span className="proposal-kicker">موردون موحّدون</span>
                <h3>{editingSupId ? 'Editar fornecedor' : 'مورد جديد'}</h3>
              </div>
              <button type="button" className="btn btn-quieto" aria-label="إغلاق" onClick={() => setDrawer(null)}>
                <X size={16} />
              </button>
            </div>
            <form
              className="proposal-fields"
              onSubmit={async (e) => {
                e.preventDefault();
                const url = editingSupId ? `/api/catalog/v3/suppliers/${editingSupId}` : '/api/catalog/v3/suppliers';
                const method = editingSupId ? 'PATCH' : 'POST';
                const r = await fetch(url, {
                  method,
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    ...supForm,
                    default_lead_time_days: Number(supForm.default_lead_time_days || 2),
                    min_order_value: Number(supForm.min_order_value || 0),
                  }),
                });
                const out = await r.json();
                if (!r.ok || !out.ok) {
                  toast(out.error || 'Erro ao salvar fornecedor.');
                  return;
                }
                setDrawer(null);
                await loadAll(true);
                toast('تم حفظ المورد.');
              }}
            >
              <label>
                الاسم / الاسم التجاري
                <input required value={supForm.name} onChange={(e) => setSupForm({ ...supForm, name: e.target.value })} />
              </label>
              <div className="sys-form-grid">
                <label>
                  WhatsApp / الهاتف
                  <input required className="mono" value={supForm.phone} onChange={(e) => setSupForm({ ...supForm, phone: e.target.value })} placeholder="5511999990000" />
                </label>
                <label>
                  البريد الإلكتروني
                  <input type="email" value={supForm.email} onChange={(e) => setSupForm({ ...supForm, email: e.target.value })} />
                </label>
              </div>
              <div className="sys-form-grid">
                <label>
                  مدة التوريد الافتراضية (أيام)
                  <input type="number" min="0" className="mono" value={supForm.default_lead_time_days} onChange={(e) => setSupForm({ ...supForm, default_lead_time_days: e.target.value })} />
                </label>
                <label>
                  الحد الأدنى للطلب (ج.س)
                  <input type="number" min="0" step="0.01" className="mono" value={supForm.min_order_value} onChange={(e) => setSupForm({ ...supForm, min_order_value: e.target.value })} />
                </label>
              </div>
              <label>
                الشروط التجارية
                <input value={supForm.payment_terms} onChange={(e) => setSupForm({ ...supForm, payment_terms: e.target.value })} placeholder="مثال: Pix فوري بخصم 5% أو 28 يوماً بالأجل" />
              </label>
              <label className="trk-check-row">
                <input type="checkbox" checked={supForm.authorized_auto_buy} onChange={(e) => setSupForm({ ...supForm, authorized_auto_buy: e.target.checked })} />
                مسموح بإرسال إعادة التوريد تلقائياً (داخل الحد المضبوط)
              </label>
              <div className="proposal-drawer-actions">
                <button type="button" className="btn" onClick={() => setDrawer(null)}>Cancelar</button>
                <button type="submit" className="btn btn-acao">حفظ المورد</button>
              </div>
            </form>
          </section>
        </aside>
      )}

      {/* Drawer 6: Vincular Fornecedor ao Produto */}
      {drawer === 'link_supplier' && selectedProduct && (
        <aside className="proposal-drawer-backdrop" role="dialog" aria-modal="true" aria-label="ربط مورد" onClick={() => setDrawer('product_detail')}>
          <section className="proposal-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="proposal-drawer-head">
              <div>
                <span className="proposal-kicker">{selectedProduct.name}</span>
                <h3>ربط المورد وسعر الشراء</h3>
              </div>
              <button type="button" className="btn btn-quieto" aria-label="إغلاق" onClick={() => setDrawer('product_detail')}>
                <X size={16} />
              </button>
            </div>
            <form
              className="proposal-fields"
              onSubmit={async (e) => {
                e.preventDefault();
                const r = await fetch(`/api/catalog/v3/products/${selectedProduct.id}/suppliers`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    ...linkSupForm,
                    purchase_price: Number(linkSupForm.purchase_price || 0),
                    min_order_qty: Number(linkSupForm.min_order_qty || 1),
                    lead_time_days: Number(linkSupForm.lead_time_days || 2),
                  }),
                });
                const out = await r.json();
                if (out.ok) {
                  setSelectedProduct(out.product);
                  setDrawer('product_detail');
                  await loadAll(false);
                  toast('تم ربط المورد بالعنصر.');
                }
              }}
            >
              <label>
                المورد
                <select required value={linkSupForm.supplier_id} onChange={(e) => setLinkSupForm({ ...linkSupForm, supplier_id: e.target.value })}>
                  <option value="">اختر...</option>
                  {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </label>
              <div className="sys-form-grid">
                <label>
                  سعر الشراء (ج.س/{selectedProduct.unit})
                  <input required type="number" min="0" step="0.01" className="mono" value={linkSupForm.purchase_price} onChange={(e) => setLinkSupForm({ ...linkSupForm, purchase_price: e.target.value })} />
                </label>
                <label>
                  أقل كمية للشراء
                  <input type="number" min="0.01" step="0.01" className="mono" value={linkSupForm.min_order_qty} onChange={(e) => setLinkSupForm({ ...linkSupForm, min_order_qty: e.target.value })} />
                </label>
              </div>
              <div className="sys-form-grid">
                <label>
                  مدة التوريد (أيام)
                  <input type="number" min="0" className="mono" value={linkSupForm.lead_time_days} onChange={(e) => setLinkSupForm({ ...linkSupForm, lead_time_days: e.target.value })} />
                </label>
                <label>
                  التوفر المعلن
                  <select value={linkSupForm.availability_status} onChange={(e) => setLinkSupForm({ ...linkSupForm, availability_status: e.target.value })}>
                    <option value="available">متاح</option>
                    <option value="limited">محدود</option>
                    <option value="unavailable">غير متاح</option>
                  </select>
                </label>
              </div>
              <label>
                الشرط التجاري
                <input value={linkSupForm.commercial_terms} onChange={(e) => setLinkSupForm({ ...linkSupForm, commercial_terms: e.target.value })} placeholder="مثال: شحن مجاني فوق 500 ج.س" />
              </label>
              <label className="trk-check-row">
                <input type="checkbox" checked={linkSupForm.is_preferred} onChange={(e) => setLinkSupForm({ ...linkSupForm, is_preferred: e.target.checked })} />
                اجعل هذا المورد المفضل للعنصر
              </label>
              <div className="proposal-drawer-actions">
                <button type="button" className="btn" onClick={() => setDrawer('product_detail')}>رجوع</button>
                <button type="submit" className="btn btn-acao">حفظ الربط</button>
              </div>
            </form>
          </section>
        </aside>
      )}

      {/* Drawer 7: Rotinas Automáticas & Limites Operacionais */}
      {drawer === 'automation' && autoForm && (
        <aside className="proposal-drawer-backdrop" role="dialog" aria-modal="true" aria-label="روتين إعادة التوريد" onClick={() => setDrawer(null)}>
          <section className="proposal-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="proposal-drawer-head">
              <div>
                <span className="proposal-kicker">أتمتة العمليات</span>
                <h3>الروتين اليومي وحدود الشراء</h3>
              </div>
              <button type="button" className="btn btn-quieto" aria-label="إغلاق" onClick={() => setDrawer(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="proposal-fields">
              <label className="trk-check-row">
                <input type="checkbox" checked={Boolean(autoForm.dailyReportEnabled)} onChange={(e) => setAutoForm({ ...autoForm, dailyReportEnabled: e.target.checked })} />
                إرسال تقرير يومي بالمبيعات والمواد المستهلكة
              </label>
              <div className="sys-form-grid">
                <label>
                  وقت التقرير
                  <input type="time" className="mono" value={autoForm.dailyReportTime} onChange={(e) => setAutoForm({ ...autoForm, dailyReportTime: e.target.value })} />
                </label>
                <label>
                  WhatsApp المستقبل
                  <input className="mono" value={autoForm.reportPhone} onChange={(e) => setAutoForm({ ...autoForm, reportPhone: e.target.value })} placeholder="5511999990000" />
                </label>
              </div>

              <h4 className="fin-subhead">إعادة توريد تلقائية بقيود</h4>
              <label className="trk-check-row">
                <input type="checkbox" checked={Boolean(autoForm.autoRestockEnabled)} onChange={(e) => setAutoForm({ ...autoForm, autoRestockEnabled: e.target.checked })} />
                تفعيل روتين إعادة التوريد التلقائي
              </label>
              <div className="sys-form-grid">
                <label>
                  وضع التشغيل
                  <select value={autoForm.autoRestockMode} onChange={(e) => setAutoForm({ ...autoForm, autoRestockMode: e.target.value })}>
                    <option value="suggest_only">الاقتراح فقط</option>
                    <option value="draft_po">إنشاء طلبات شراء كمسودات</option>
                    <option value="auto_send">الإرسال إلى الموردين المعتمدين</option>
                  </select>
                </label>
                <label>
                  الحد المالي لكل طلب (ج.س)
                  <input type="number" min="0" step="10" className="mono" value={autoForm.autoRestockMaxValueBrl} onChange={(e) => setAutoForm({ ...autoForm, autoRestockMaxValueBrl: Number(e.target.value) })} />
                </label>
              </div>

              <div className="proposal-drawer-actions">
                <button
                  type="button"
                  className="btn btn-acao"
                  onClick={async () => {
                    await handleSaveSettings(autoForm, 'Rotinas operacionais salvas.');
                  }}
                >
                  حفظ القواعد
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={async () => {
                    const r = await fetch('/api/catalog/v3/routines/run', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ sendReport: false, executeAutoRestock: true }),
                    });
                    const out = await r.json();
                    if (out.ok) {
                      await loadAll(true);
                      toast(out.summary);
                    }
                  }}
                >
                  <RefreshCw size={13} /> التنفيذ الآن
                </button>
              </div>

              {automationRuns.length > 0 && (
                <>
                  <h4 className="fin-subhead">أحدث التنفيذات</h4>
                  <div className="trk-flat-list">
                    {automationRuns.slice(0, 6).map((r) => (
                      <div key={r.id} className="trk-flat-item">
                        <div className="trk-flat-main">
                          <strong>{r.summary}</strong>
                          <span>{r.kind}</span>
                        </div>
                        <span className="mono" style={{ fontSize: 11, color: 'var(--tinta-3)' }}>{fmtDate(r.created_at)}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </section>
        </aside>
      )}

      {/* Drawer 8: Relatório Operacional do Dia */}
      {drawer === 'daily_report' && dailyReport && (
        <aside className="proposal-drawer-backdrop" role="dialog" aria-modal="true" aria-label="تقرير اليوم" onClick={() => setDrawer(null)}>
          <section className="proposal-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="proposal-drawer-head">
              <div>
                <span className="proposal-kicker">المحصلة اليومية · {dailyReport.date}</span>
                <h3>المبيعات واستهلاك المواد اليوم</h3>
              </div>
              <button type="button" className="btn btn-quieto" aria-label="إغلاق" onClick={() => setDrawer(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="proposal-fields">
              <ul className="trk-cov-list">
                <li><span>المبيع اليوم</span><strong className="mono">{fmtMoney(dailyReport.totalRevenueBrl)}</strong></li>
                <li><span>تكلفة الطلبات اليوم</span><strong className="mono">{fmtMoney(dailyReport.totalOrdersCostBrl)}</strong></li>
                <li><span>عناصر حرجة تحتاج توريداً</span><strong className="mono">{dailyReport.criticalRestockCount}</strong></li>
              </ul>

              <h4 className="fin-subhead">المنتجات المبيعة اليوم</h4>
              {dailyReport.soldProducts.length === 0 ? (
                <p className="cli-d-muted">لا توجد طلبات مسجّلة اليوم.</p>
              ) : (
                <ul className="trk-cov-list">
                  {dailyReport.soldProducts.map((p: any, i: number) => (
                    <li key={i}>
                      <span>{p.item_name} ({p.qty} وحدة)</span>
                      <strong className="mono">{fmtMoney(p.revenue)}</strong>
                    </li>
                  ))}
                </ul>
              )}

              <h4 className="fin-subhead">المواد والمخزون المستهلك اليوم</h4>
              {dailyReport.consumedItems.length === 0 ? (
                <p className="cli-d-muted">لا يوجد استهلاك مسجّل اليوم.</p>
              ) : (
                <ul className="trk-cov-list">
                  {dailyReport.consumedItems.map((c: any, i: number) => (
                    <li key={i}>
                      <span>{c.product_name}</span>
                      <strong className="mono">{c.qty} {c.unit}</strong>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </aside>
      )}
    </div>
  );
}
