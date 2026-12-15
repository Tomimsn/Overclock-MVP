'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Image as ImageIcon,
  Link2,
  Loader2,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import { Panel, Tag } from '@/components/ui/Primitives';
import {
  BACKGROUND_CATEGORIES,
  BACKGROUNDS,
  type BackgroundCategory,
  DEFAULT_BACKGROUND_ID,
  DEFAULT_CUSTOM_FALLBACK_GRADIENT,
} from '@/domain/constants';
import { useOverclockData } from '@/state/OverclockContext';

type BgFilterTab = 'all' | 'custom' | BackgroundCategory;

interface GalleryItem {
  id: string;
  label: string;
  cat: BackgroundCategory | 'custom';
  url: string;
  thumbUrl: string;
  fallbackGradient: string;
  isCustom: boolean;
  source: 'builtin' | 'upload' | 'url';
}

/** Uses lighter responsive Unsplash width for gallery thumbnails so browsing 30+ images stays fast. */
function toThumbUrl(url: string): string {
  if (!url) return '';
  if (url.includes('images.unsplash.com') && url.includes('w=1920')) {
    return url.replace('w=1920', 'w=480').replace('q=80', 'q=65');
  }
  return url;
}

const BgThumbnail = React.memo(function BgThumbnail({
  item,
  onBroken,
}: {
  item: GalleryItem;
  onBroken?: (id: string) => void;
}) {
  const [failed, setFailed] = useState(false);

  if (item.id === 'none') {
    return (
      <div className="w-full h-14 rounded-[4px] bg-[var(--bg4)] mb-1.5 flex items-center justify-center font-mono-oc text-[9px] text-[var(--text3)] border border-[var(--border)]">
        NINGUNO
      </div>
    );
  }

  return (
    <div
      className="relative w-full h-14 rounded-[4px] overflow-hidden mb-1.5 border border-[var(--border)]"
      style={{ background: item.fallbackGradient }}
    >
      {item.thumbUrl && !failed && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={item.thumbUrl}
          alt={item.label}
          referrerPolicy="no-referrer"
          loading="lazy"
          decoding="async"
          onError={() => {
            setFailed(true);
            onBroken?.(item.id);
          }}
          className="w-full h-full object-cover"
        />
      )}
      {failed && (
        <span className="absolute bottom-0.5 right-0.5 px-1 bg-black/70 font-mono-oc text-[8px] text-[var(--amber)]">
          FALLBACK
        </span>
      )}
    </div>
  );
});

/**
 * Full Background System Manager:
 * - Gallery of all built-in + custom uploaded/URL backgrounds
 * - Live preview frame BEFORE applying
 * - Static image device upload (persisted in IndexedDB)
 * - External static image URL addition with live probe validation
 * - Delete custom backgrounds & restore default background
 * - Clear loading, error, and fallback states
 */
export function BackgroundManager() {
  const {
    data,
    customBackgrounds,
    resolvedBgUrls,
    backgroundErrorId,
    selectBackground,
    restoreDefaultBackground,
    addUploadedBackground,
    addUrlBackground,
    deleteCustomBackground,
    showToast,
  } = useOverclockData();

  const [previewId, setPreviewId] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<BgFilterTab>('all');
  const [previewImgStatus, setPreviewImgStatus] = useState<'idle' | 'loading' | 'loaded' | 'error'>(
    'idle',
  );
  const [urlInput, setUrlInput] = useState('');
  const [urlLabelInput, setUrlLabelInput] = useState('');
  const [submittingUrl, setSubmittingUrl] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const gallery = useMemo<GalleryItem[]>(() => {
    const customItems: GalleryItem[] = customBackgrounds.map((cb) => {
      const resolved = cb.source === 'upload' ? (resolvedBgUrls[cb.id] ?? '') : (cb.url ?? '');
      return {
        id: cb.id,
        label: cb.label,
        cat: 'custom',
        url: resolved,
        thumbUrl: resolved,
        fallbackGradient: DEFAULT_CUSTOM_FALLBACK_GRADIENT,
        isCustom: true,
        source: cb.source,
      };
    });

    const builtinItems: GalleryItem[] = BACKGROUNDS.map((b) => ({
      id: b.id,
      label: b.label,
      cat: b.cat,
      url: b.url,
      thumbUrl: toThumbUrl(b.url),
      fallbackGradient: b.fallbackGradient,
      isCustom: false,
      source: 'builtin',
    }));

    return [...customItems, ...builtinItems];
  }, [customBackgrounds, resolvedBgUrls]);

  const visibleGallery = useMemo(() => {
    if (categoryFilter === 'all') return gallery;
    if (categoryFilter === 'custom') return gallery.filter((g) => g.isCustom);
    return gallery.filter((g) => g.cat === categoryFilter);
  }, [gallery, categoryFilter]);

  const countsByCategory = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const g of gallery) {
      counts[g.cat] = (counts[g.cat] || 0) + 1;
    }
    return counts;
  }, [gallery]);

  const activeId = data.settings.selectedBg || DEFAULT_BACKGROUND_ID;
  const effectivePreviewId = previewId ?? activeId;
  const previewItem =
    gallery.find((g) => g.id === effectivePreviewId) ??
    gallery.find((g) => g.id === activeId) ??
    gallery[0];

  const isPreviewDifferent = previewItem && previewItem.id !== activeId;

  const handleSelectPreview = (id: string) => {
    setPreviewId(id);
    setPreviewImgStatus('loading');
    setFormError(null);
  };

  const handleApplyPreview = () => {
    if (!previewItem) return;
    selectBackground(previewItem.id);
    showToast(`Fondo aplicado: ${previewItem.label}`);
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError(null);
    setUploadingFile(true);
    try {
      const res = await addUploadedBackground(file);
      if (!res.ok) {
        setFormError(res.error ?? 'Error al cargar la imagen.');
      } else if (res.id) {
        setPreviewId(res.id);
        setPreviewImgStatus('loading');
      }
    } finally {
      setUploadingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAddUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmittingUrl(true);
    try {
      const res = await addUrlBackground(urlInput, urlLabelInput);
      if (!res.ok) {
        setFormError(res.error ?? 'No se pudo agregar la URL.');
      } else if (res.id) {
        setUrlInput('');
        setUrlLabelInput('');
        setPreviewId(res.id);
        setPreviewImgStatus('loading');
      }
    } finally {
      setSubmittingUrl(false);
    }
  };

  const handleDeleteCustom = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await deleteCustomBackground(id);
    if (previewId === id) {
      setPreviewId(DEFAULT_BACKGROUND_ID);
    }
  };

  return (
    <Panel
      title="FONDO DE PANTALLA Y GALERÍA"
      action={
        <button
          type="button"
          onClick={() => {
            restoreDefaultBackground();
            setPreviewId(DEFAULT_BACKGROUND_ID);
          }}
          className="oc-btn oc-btn-ghost !text-[10px] !py-1 !px-2"
          title="Restaurar fondo predeterminado"
        >
          <RotateCcw size={11} />
          PREDETERMINADO
        </button>
      }
    >
      {/* Active broken-URL warning */}
      {backgroundErrorId === activeId && (
        <div className="flex items-center gap-2 mb-3 p-2.5 rounded-[2px] border border-[rgba(255,128,0,0.35)] bg-[var(--amber-glow)] font-mono-oc text-[10px] text-[var(--amber)]">
          <AlertTriangle size={13} className="shrink-0" />
          La imagen externa del fondo activo no está disponible; se muestra el respaldo visual.
        </div>
      )}

      {/* Live Preview Before Applying */}
      {previewItem && (
        <div className="mb-4 rounded-[2px] border border-[var(--border2)] overflow-hidden bg-[var(--bg3)]">
          <div
            className="relative h-32 sm:h-36 w-full overflow-hidden flex items-end p-3"
            style={{ background: previewItem.fallbackGradient }}
            data-testid="bg-preview-box"
          >
            {previewItem.id !== 'none' && previewItem.url && previewImgStatus !== 'error' && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={previewItem.url}
                src={previewItem.url}
                alt={`Vista previa: ${previewItem.label}`}
                referrerPolicy="no-referrer"
                onLoad={() => setPreviewImgStatus('loaded')}
                onError={() => setPreviewImgStatus('error')}
                className="absolute inset-0 w-full h-full object-cover opacity-75 transition-opacity duration-300"
              />
            )}

            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'linear-gradient(180deg, rgba(2,6,12,0.18) 0%, rgba(2,6,12,0.84) 100%)',
              }}
            />

            <div className="relative z-10 w-full flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 mb-0.5">
                  {previewItem.id === activeId ? (
                    <Tag variant="green">ACTIVO</Tag>
                  ) : (
                    <Tag variant="cyan">VISTA PREVIA</Tag>
                  )}
                  {previewItem.isCustom && (
                    <Tag variant="purple">
                      {previewItem.source === 'upload' ? 'LOCAL' : 'URL'}
                    </Tag>
                  )}
                  {previewImgStatus === 'error' && (
                    <Tag variant="amber">RESPALDO VISUAL</Tag>
                  )}
                </div>
                <div className="font-hud text-[14px] font-extrabold tracking-wider text-[var(--text)] truncate">
                  {previewItem.label}
                </div>
              </div>

              <button
                type="button"
                onClick={handleApplyPreview}
                disabled={!isPreviewDifferent}
                data-testid="apply-bg-btn"
                className={`oc-btn !py-1.5 !px-3 !text-[11px] ${
                  isPreviewDifferent
                    ? 'oc-btn-primary'
                    : 'opacity-50 cursor-default'
                }`}
              >
                <Check size={12} />
                {isPreviewDifferent ? 'APLICAR FONDO' : 'APLICADO'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Upload Static Image + Add by URL */}
      <div className="mb-4 p-3 rounded-[2px] border border-[var(--border)] bg-[var(--bg3)] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-hud text-[11px] font-bold tracking-[2px] uppercase text-[var(--text2)] flex items-center gap-1.5">
            <ImageIcon size={13} className="text-[var(--accent)]" />
            IMAGEN PERSONALIZADA (ESTÁTICA)
          </div>
          <button
            type="button"
            disabled={uploadingFile}
            onClick={() => fileInputRef.current?.click()}
            className="oc-btn oc-btn-outline !text-[10px] !py-1.5 !px-2.5"
          >
            {uploadingFile ? (
              <Loader2 size={12} className="animate-spin" />
            ) : (
              <Upload size={12} />
            )}
            SUBIR DESDE DISPOSITIVO
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif,image/bmp"
            className="hidden"
            aria-label="Subir imagen de fondo"
            onChange={handleUploadFile}
          />
        </div>

        <form onSubmit={handleAddUrl} className="space-y-2 pt-2 border-t border-[var(--border)]">
          <div className="oc-label flex items-center gap-1">
            <Link2 size={10} />
            AGREGAR IMAGEN POR URL (HTTPS)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_120px_auto] gap-1.5">
            <input
              type="text"
              className="oc-input !py-1.5 !text-[11px]"
              placeholder="https://ejemplo.com/fondo.jpg"
              aria-label="URL de imagen de fondo"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
            />
            <input
              type="text"
              className="oc-input !py-1.5 !text-[11px]"
              placeholder="Nombre (opcional)"
              aria-label="Nombre del fondo"
              value={urlLabelInput}
              onChange={(e) => setUrlLabelInput(e.target.value)}
            />
            <button
              type="submit"
              disabled={submittingUrl}
              className="oc-btn oc-btn-outline !py-1.5 !px-3 !text-[10px] whitespace-nowrap"
            >
              {submittingUrl ? <Loader2 size={12} className="animate-spin" /> : 'AGREGAR URL'}
            </button>
          </div>
        </form>

        {formError && (
          <div
            role="alert"
            className="font-mono-oc text-[10px] text-[var(--red)] bg-[var(--red-glow)] border border-[rgba(239,26,45,0.3)] rounded-[2px] px-2.5 py-1.5"
          >
            ⚠ {formError}
          </div>
        )}
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 mb-3" role="tablist" aria-label="Categorías de fondos">
        <button
          type="button"
          role="tab"
          aria-selected={categoryFilter === 'all'}
          data-testid="bg-cat-all"
          onClick={() => setCategoryFilter('all')}
          className={`px-2.5 py-1 rounded-full border font-hud text-[10px] font-bold tracking-[1.2px] uppercase cursor-pointer transition-colors ${
            categoryFilter === 'all'
              ? 'border-[var(--accent)] bg-[var(--accent-glow)] text-[var(--accent)]'
              : 'border-[var(--border)] bg-[var(--bg3)] text-[var(--text2)] hover:border-[var(--border2)]'
          }`}
        >
          TODOS ({gallery.length})
        </button>

        {customBackgrounds.length > 0 && (
          <button
            type="button"
            role="tab"
            aria-selected={categoryFilter === 'custom'}
            data-testid="bg-cat-custom"
            onClick={() => setCategoryFilter('custom')}
            className={`px-2.5 py-1 rounded-full border font-hud text-[10px] font-bold tracking-[1.2px] uppercase cursor-pointer transition-colors ${
              categoryFilter === 'custom'
                ? 'border-[var(--accent)] bg-[var(--accent-glow)] text-[var(--accent)]'
                : 'border-[var(--border)] bg-[var(--bg3)] text-[var(--text2)] hover:border-[var(--border2)]'
            }`}
          >
            MIS FONDOS ({customBackgrounds.length})
          </button>
        )}

        {BACKGROUND_CATEGORIES.map((cat) => {
          const count = countsByCategory[cat.id] ?? 0;
          const active = categoryFilter === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`bg-cat-${cat.id}`}
              onClick={() => setCategoryFilter(cat.id)}
              className={`px-2.5 py-1 rounded-full border font-hud text-[10px] font-bold tracking-[1.2px] uppercase cursor-pointer transition-colors ${
                active
                  ? 'border-[var(--accent)] bg-[var(--accent-glow)] text-[var(--accent)]'
                  : 'border-[var(--border)] bg-[var(--bg3)] text-[var(--text2)] hover:border-[var(--border2)]'
              }`}
            >
              {cat.label} ({count})
            </button>
          );
        })}
      </div>

      {/* Gallery Grid */}
      <div className="oc-label mb-2">
        GALERÍA ({visibleGallery.length} MOSTRADOS — CLIC PARA VISTA PREVIA)
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[380px] overflow-y-auto pr-1">
        {visibleGallery.map((item) => {
          const isActive = item.id === activeId;
          const isPreviewing = item.id === previewItem?.id;

          return (
            <div
              key={item.id}
              role="button"
              tabIndex={0}
              onClick={() => handleSelectPreview(item.id)}
              onDoubleClick={() => {
                handleSelectPreview(item.id);
                selectBackground(item.id);
                showToast(`Fondo aplicado: ${item.label}`);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleSelectPreview(item.id);
                }
              }}
              className={`relative rounded-[2px] border p-2 text-center cursor-pointer transition-all bg-[var(--bg3)] ${
                isActive
                  ? 'border-[var(--accent)] bg-[var(--accent-glow)]'
                  : isPreviewing
                    ? 'border-[var(--text2)] bg-[var(--surface2)]'
                    : 'border-[var(--border)] hover:border-[var(--border2)]'
              }`}
            >
              {item.isCustom && (
                <button
                  type="button"
                  onClick={(e) => void handleDeleteCustom(item.id, e)}
                  title={`Eliminar fondo ${item.label}`}
                  aria-label={`Eliminar fondo ${item.label}`}
                  className="absolute top-1.5 right-1.5 z-10 w-5 h-5 rounded-[2px] bg-black/75 text-[var(--text2)] hover:text-[var(--red)] flex items-center justify-center cursor-pointer"
                >
                  <Trash2 size={11} />
                </button>
              )}

              {isActive && (
                <span className="absolute top-1.5 left-1.5 z-10 px-1 py-0.5 rounded-[1px] bg-[var(--accent)] text-[var(--bg)] font-hud text-[8px] font-extrabold tracking-wider">
                  ACTIVO
                </span>
              )}

              <BgThumbnail item={item} />

              <div className="font-mono-oc text-[9px] tracking-wider text-[var(--text2)] truncate">
                {item.label}
              </div>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}
