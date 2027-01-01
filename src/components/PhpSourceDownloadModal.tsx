import React, { useMemo, useState } from 'react';
import JSZip from 'jszip';
import { PHP_PROJECT_FILES, PhpFileItem } from '../data/phpSourceFiles';
import {
  BundledAssetItem,
  BundledAssetKind,
  MediaSourceState,
  ZipAssetStats,
  addAssetsToZip,
  collectBundledAssets,
  parseDataUrl,
  rasterizeSvgToPngBlob,
} from '../utils/phpZipAssets';
import {
  Download,
  FileCode,
  Database,
  FolderArchive,
  Check,
  Copy,
  X,
  Server,
  ExternalLink,
  ShieldCheck,
  Code,
  Image as ImageIcon,
  Paperclip,
  Globe,
  AlertCircle,
  Eye,
  FileText,
  Sparkles,
  FileSpreadsheet,
  Package,
} from 'lucide-react';

interface PhpSourceDownloadModalProps {
  isOpen: boolean;
  onClose: () => void;
  isDarkMode: boolean;
  mediaState: MediaSourceState;
}

type ExplorerFilter = 'all' | 'code' | 'design' | 'data' | 'media';

const ASSET_KIND_BADGE: Record<BundledAssetKind, { label: string; className: string }> = {
  logo: { label: 'LOGO', className: 'bg-blue-500/15 text-blue-600 dark:text-blue-300' },
  icon: { label: 'IKON', className: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300' },
  ornament: { label: 'ORNAMEN', className: 'bg-purple-500/15 text-purple-600 dark:text-purple-300' },
  upload: { label: 'UPLOAD', className: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300' },
  attachment: { label: 'LAMPIRAN', className: 'bg-amber-500/15 text-amber-700 dark:text-amber-300' },
  data: { label: 'DATA', className: 'bg-teal-500/15 text-teal-600 dark:text-teal-300' },
  external: { label: 'URL', className: 'bg-sky-500/15 text-sky-600 dark:text-sky-300' },
  security: { label: 'KEAMANAN', className: 'bg-rose-500/15 text-rose-600 dark:text-rose-300' },
};

const triggerBlobDownload = (blob: Blob, fileName: string) => {
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  window.URL.revokeObjectURL(url);
  document.body.removeChild(a);
};

export const PhpSourceDownloadModal: React.FC<PhpSourceDownloadModalProps> = ({
  isOpen,
  onClose,
  isDarkMode,
  mediaState,
}) => {
  const [selectedFile, setSelectedFile] = useState<PhpFileItem | null>(PHP_PROJECT_FILES[0]);
  const [selectedAsset, setSelectedAsset] = useState<BundledAssetItem | null>(null);
  const [explorerFilter, setExplorerFilter] = useState<ExplorerFilter>('all');
  const [assetViewMode, setAssetViewMode] = useState<'preview' | 'code'>('preview');
  const [includeExternalImages, setIncludeExternalImages] = useState<boolean>(true);
  const [copied, setCopied] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [zipProgress, setZipProgress] = useState<string | null>(null);
  const [zipError, setZipError] = useState<string | null>(null);
  const [downloadSuccess, setDownloadSuccess] = useState(false);
  const [lastZipLabel, setLastZipLabel] = useState<string>('ZIP lengkap');
  const [zipStats, setZipStats] = useState<ZipAssetStats | null>(null);

  const bundledAssets = useMemo(
    () => (isOpen ? collectBundledAssets(mediaState) : []),
    [mediaState, isOpen]
  );

  const mediaSummary = useMemo(() => {
    let logosAndIcons = 0;
    let ornaments = 0;
    let dataFiles = 0;
    let uploaded = 0;
    let attachments = 0;
    let external = 0;
    bundledAssets.forEach((a) => {
      if (a.kind === 'logo' || a.kind === 'icon') logosAndIcons++;
      else if (a.kind === 'ornament') ornaments++;
      else if (a.kind === 'data') dataFiles++;
      else if (a.kind === 'upload') uploaded++;
      else if (a.kind === 'attachment') attachments++;
      else if (a.kind === 'external') external++;
    });
    return { logosAndIcons, ornaments, dataFiles, uploaded, attachments, external };
  }, [bundledAssets]);

  if (!isOpen) return null;

  const totalBundleCount = PHP_PROJECT_FILES.length + bundledAssets.length;
  const showCodeList = explorerFilter === 'all' || explorerFilter === 'code';
  const filteredAssets = bundledAssets.filter((a) => {
    if (explorerFilter === 'all') return true;
    if (explorerFilter === 'code') return false;
    if (explorerFilter === 'design') {
      return a.kind === 'logo' || a.kind === 'icon' || a.kind === 'ornament';
    }
    if (explorerFilter === 'data') {
      return a.kind === 'data' || a.kind === 'security';
    }
    return a.kind === 'upload' || a.kind === 'attachment' || a.kind === 'external';
  });
  const showMediaList = explorerFilter !== 'code' && filteredAssets.length > 0;

  const handleSelectCodeFile = (file: PhpFileItem) => {
    setSelectedFile(file);
    setSelectedAsset(null);
    setCopied(false);
  };

  const handleSelectAsset = (asset: BundledAssetItem) => {
    setSelectedAsset(asset);
    setSelectedFile(null);
    setAssetViewMode(asset.mimeType.startsWith('image/') ? 'preview' : 'code');
    setCopied(false);
  };

  // Handle Download ZIP (full project OR assets & data only)
  const runZipExport = async (mode: 'full' | 'assets') => {
    try {
      setIsZipping(true);
      setZipError(null);
      setDownloadSuccess(false);
      const isFull = mode === 'full';
      setZipProgress(
        isFull
          ? 'Menyiapkan kode PHP, SQL & struktur paket...'
          : 'Menyiapkan rekap aset, ornamen, ikon, gambar & data...'
      );

      const freshAssets = collectBundledAssets(mediaState);
      const zip = new JSZip();
      const folderName = isFull
        ? 'smk-yapek-gombong-lengkap'
        : 'smk-yapek-gombong-aset-data';
      const rootFolder = zip.folder(folderName) || zip;

      if (isFull) {
        PHP_PROJECT_FILES.forEach((file) => {
          rootFolder.file(file.path, file.content);
        });
      }

      const stats = await addAssetsToZip(
        rootFolder,
        freshAssets,
        includeExternalImages,
        (label, current, total) => {
          setZipProgress(`Menyertakan berkas (${current}/${total}): ${label}`);
        }
      );

      setZipProgress('Mengompres arsip .ZIP...');
      const content = await zip.generateAsync({ type: 'blob' });
      const dateStamp = new Date().toISOString().split('T')[0];
      triggerBlobDownload(
        content,
        isFull
          ? `smk-yapek-gombong-lengkap-${dateStamp}.zip`
          : `smk-yapek-gombong-aset-data-${dateStamp}.zip`
      );

      setLastZipLabel(isFull ? 'ZIP lengkap' : 'ZIP aset & data');
      setZipStats(stats);
      setDownloadSuccess(true);
    } catch (err) {
      console.error('Gagal membuat file ZIP:', err);
      setZipError('Terjadi kesalahan saat mengompres berkas ZIP. Silakan coba lagi.');
    } finally {
      setIsZipping(false);
      setZipProgress(null);
    }
  };

  const handleDownloadZip = () => void runZipExport('full');
  const handleDownloadAssetsOnlyZip = () => void runZipExport('assets');

  // Download individual source file
  const handleDownloadSingleFile = (file: PhpFileItem) => {
    const blob = new Blob([file.content], { type: 'text/plain;charset=utf-8' });
    triggerBlobDownload(blob, file.name);
  };

  // Download individual media / icon / upload asset
  const handleDownloadSingleAsset = async (asset: BundledAssetItem) => {
    try {
      setZipError(null);

      if (asset.rasterize) {
        const pngBlob = await rasterizeSvgToPngBlob(
          asset.rasterize.svg,
          asset.rasterize.width,
          asset.rasterize.height
        );
        if (pngBlob) {
          triggerBlobDownload(pngBlob, asset.name);
          return;
        }
      }

      if (typeof asset.textContent === 'string') {
        const blob = new Blob([asset.textContent], { type: `${asset.mimeType};charset=utf-8` });
        triggerBlobDownload(blob, asset.name);
        return;
      }

      if (asset.dataUrl) {
        const parsed = parseDataUrl(asset.dataUrl);
        if (parsed) {
          const byteChars = atob(parsed.base64);
          const bytes = new Uint8Array(byteChars.length);
          for (let i = 0; i < byteChars.length; i++) {
            bytes[i] = byteChars.charCodeAt(i);
          }
          triggerBlobDownload(new Blob([bytes], { type: parsed.mimeType }), asset.name);
          return;
        }
      }

      if (asset.remoteUrl) {
        const res = await fetch(asset.remoteUrl, { mode: 'cors' });
        if (!res.ok) throw new Error('HTTP error');
        const blob = await res.blob();
        triggerBlobDownload(blob, asset.name);
      }
    } catch {
      setZipError(
        `Tidak dapat mengunduh ${asset.name} secara langsung (mungkin dibatasi CORS oleh server asal).`
      );
    }
  };

  // Copy active code/text to clipboard
  const handleCopyText = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const renderAssetIcon = (kind: BundledAssetKind, isSelected: boolean) => {
    const colorClass = isSelected ? 'text-amber-300' : '';
    switch (kind) {
      case 'ornament':
        return <Sparkles className={`w-3.5 h-3.5 flex-shrink-0 ${colorClass || 'text-purple-500'}`} />;
      case 'data':
        return <FileSpreadsheet className={`w-3.5 h-3.5 flex-shrink-0 ${colorClass || 'text-teal-500'}`} />;
      case 'attachment':
        return <Paperclip className={`w-3.5 h-3.5 flex-shrink-0 ${colorClass || 'text-amber-500'}`} />;
      case 'security':
        return <ShieldCheck className={`w-3.5 h-3.5 flex-shrink-0 ${colorClass || 'text-rose-500'}`} />;
      case 'external':
        return <Globe className={`w-3.5 h-3.5 flex-shrink-0 ${colorClass || 'text-sky-500'}`} />;
      default:
        return <ImageIcon className={`w-3.5 h-3.5 flex-shrink-0 ${colorClass || 'text-emerald-500'}`} />;
    }
  };

  const activeTextContent = selectedFile
    ? selectedFile.content
    : selectedAsset?.textContent ?? null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
      <div
        className={`relative w-full max-w-6xl max-h-[92vh] flex flex-col rounded-3xl border shadow-2xl overflow-hidden transition-colors ${
          isDarkMode
            ? 'bg-slate-900 border-slate-700 text-slate-100'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        {/* Header Modal */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6 border-b border-slate-200 dark:border-slate-800 bg-gradient-to-r from-[#0F4374] to-[#1c5f9e] text-white">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-400 text-slate-950 uppercase">
                Rekap Lengkap (.ZIP)
              </span>
              <span className="text-xs text-blue-200">PHP • MySQL • Ornamen • Ikon • Data</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black flex items-center gap-2">
              <FolderArchive className="w-6 h-6 text-amber-300" />
              <span>Rekap &amp; Download Semua File, Aset &amp; Data</span>
            </h2>
            <p className="text-xs text-blue-100 max-w-2xl">
              Bundel lengkap kode sumber PHP Native, basis data MySQL (<code>data/database_mysql_xampp.sql</code>), JSON &amp; template CSV (<code>data/</code>), logo &amp; ikon (<code>assets/icons/</code>), ornamen vektor (<code>assets/ornaments/</code>), serta seluruh gambar, foto wajah AI &amp; lampiran (<code>uploads/</code>).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-end sm:self-auto justify-end">
            <button
              onClick={handleDownloadAssetsOnlyZip}
              disabled={isZipping}
              className="px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 active:scale-95 disabled:opacity-65 text-white font-bold text-xs flex items-center gap-1.5 transition-all"
              title="Unduh hanya ornamen, ikon, logo, gambar, foto upload & data JSON/CSV/SQL"
            >
              <Package className="w-4 h-4 text-amber-300" />
              <span>Aset &amp; Data (.ZIP)</span>
            </button>

            <button
              onClick={handleDownloadZip}
              disabled={isZipping}
              className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-95 disabled:opacity-75 text-slate-950 font-black text-xs sm:text-sm flex items-center gap-2 shadow-lg transition-all"
            >
              {isZipping ? (
                <>
                  <div className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin"></div>
                  <span>Mengompres .ZIP...</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  <span>Full Proyek (.ZIP)</span>
                </>
              )}
            </button>

            <button
              onClick={onClose}
              aria-label="Tutup modal"
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Progress Banner */}
        {isZipping && zipProgress && (
          <div className="px-4 py-2.5 bg-blue-600 text-white font-semibold text-xs flex items-center justify-center gap-2">
            <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
            <span className="truncate">{zipProgress}</span>
          </div>
        )}

        {/* Inline Error Banner */}
        {zipError && (
          <div className="px-4 py-2.5 bg-rose-500 text-white font-semibold text-xs flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{zipError}</span>
            </div>
            <button
              onClick={() => setZipError(null)}
              className="p-0.5 rounded hover:bg-white/20"
              aria-label="Tutup pesan kesalahan"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Download Success Banner */}
        {downloadSuccess && zipStats && (
          <div className="px-4 py-2.5 bg-emerald-500 text-slate-950 font-bold text-xs flex flex-wrap items-center justify-center gap-x-4 gap-y-1 shadow-inner">
            <span className="flex items-center gap-1.5">
              <Check className="w-4 h-4" />
              {lastZipLabel} berhasil diunduh!
            </span>
            <span className="font-medium">
              {lastZipLabel === 'ZIP lengkap' ? `${PHP_PROJECT_FILES.length} kode/SQL • ` : ''}
              {zipStats.logosAndIcons} logo/ikon • {zipStats.ornaments} ornamen •{' '}
              {zipStats.dataFiles} data/template • {zipStats.uploadedFiles} file upload •{' '}
              {zipStats.attachments} lampiran • {zipStats.externalFetched} URL terunduh
              {zipStats.externalSkipped > 0 ? ` (${zipStats.externalSkipped} dilewati)` : ''}
            </span>
          </div>
        )}

        {/* Main Content Area */}
        <div className="flex-1 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* Left Column: File & Asset Explorer (4 cols) */}
          <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 p-4 flex flex-col gap-3 overflow-y-auto max-h-[38vh] lg:max-h-[65vh]">
            {/* Filter Tabs */}
            <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-[10px] font-bold">
              {(
                [
                  { id: 'all', label: `Semua (${totalBundleCount})` },
                  { id: 'code', label: `Kode (${PHP_PROJECT_FILES.length})` },
                  { id: 'design', label: `Aset (${mediaSummary.logosAndIcons + mediaSummary.ornaments})` },
                  { id: 'data', label: `Data (${mediaSummary.dataFiles + 1})` },
                  { id: 'media', label: `Upload (${mediaSummary.uploaded + mediaSummary.attachments + mediaSummary.external})` },
                ] as Array<{ id: ExplorerFilter; label: string }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setExplorerFilter(tab.id)}
                  className={`flex-1 min-w-[68px] py-1.5 px-1.5 rounded-lg transition-all whitespace-nowrap ${
                    explorerFilter === tab.id
                      ? 'bg-[#0F4374] text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-700'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* External Image Download Toggle */}
            <label
              className={`flex items-start gap-2.5 p-2.5 rounded-xl border text-[11px] cursor-pointer transition-colors ${
                isDarkMode
                  ? 'bg-slate-800/60 border-slate-700 text-slate-200'
                  : 'bg-sky-50/70 border-sky-200 text-slate-700'
              }`}
            >
              <input
                type="checkbox"
                checked={includeExternalImages}
                onChange={(e) => setIncludeExternalImages(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-[#0F4374] focus:ring-[#0F4374]"
              />
              <span className="leading-snug">
                <strong className="block">Unduh &amp; sertakan gambar eksternal (URL)</strong>
                <span className="text-[10px] text-slate-500 dark:text-slate-400">
                  {mediaSummary.external > 0
                    ? `${mediaSummary.external} gambar URL akan dicoba unduh ke uploads/. Jika diblokir CORS, tercatat di DAFTAR_URL_GAMBAR_EKSTERNAL.txt.`
                    : 'Tidak ada gambar URL eksternal saat ini.'}
                </span>
              </span>
            </label>

            {/* Code Files List */}
            {showCodeList && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400 px-1 pt-1">
                  <span>KODE PHP &amp; SQL ({PHP_PROJECT_FILES.length})</span>
                  <span className="text-[10px]">PHP 7.4 / 8.0+</span>
                </div>
                {PHP_PROJECT_FILES.map((file) => {
                  const isSelected = selectedFile?.path === file.path;
                  return (
                    <button
                      key={file.path}
                      onClick={() => handleSelectCodeFile(file)}
                      className={`w-full text-left p-2 rounded-xl text-xs font-medium transition-all flex items-center justify-between gap-2 ${
                        isSelected
                          ? 'bg-[#0F4374] text-white shadow-sm font-bold'
                          : isDarkMode
                            ? 'hover:bg-slate-800 text-slate-300'
                            : 'hover:bg-slate-100 text-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        {file.category === 'database' ? (
                          <Database
                            className={`w-3.5 h-3.5 flex-shrink-0 ${
                              isSelected ? 'text-amber-300' : 'text-emerald-500'
                            }`}
                          />
                        ) : file.category === 'admin' ? (
                          <ShieldCheck
                            className={`w-3.5 h-3.5 flex-shrink-0 ${
                              isSelected ? 'text-amber-300' : 'text-blue-500'
                            }`}
                          />
                        ) : (
                          <FileCode
                            className={`w-3.5 h-3.5 flex-shrink-0 ${
                              isSelected ? 'text-amber-300' : 'text-amber-500'
                            }`}
                          />
                        )}
                        <span className="truncate">{file.path}</span>
                      </div>
                      {isSelected && (
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-400 flex-shrink-0"></span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Bundled Media / Icon / Ornament / Data List */}
            {showMediaList && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400 px-1 pt-2">
                  <span>IKON, ORNAMEN, DATA &amp; MEDIA ({filteredAssets.length})</span>
                  <span className="text-[10px]">
                    {mediaSummary.ornaments} orn • {mediaSummary.dataFiles} data
                  </span>
                </div>
                {filteredAssets.map((asset) => {
                  const isSelected = selectedAsset?.path === asset.path;
                  const badge = ASSET_KIND_BADGE[asset.kind];
                  return (
                    <button
                      key={asset.path}
                      onClick={() => handleSelectAsset(asset)}
                      className={`w-full text-left p-2 rounded-xl text-xs font-medium transition-all flex items-center justify-between gap-2 ${
                        isSelected
                          ? 'bg-[#0F4374] text-white shadow-sm font-bold'
                          : isDarkMode
                            ? 'hover:bg-slate-800 text-slate-300'
                            : 'hover:bg-slate-100 text-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate min-w-0">
                        {renderAssetIcon(asset.kind, isSelected)}
                        <span className="truncate">{asset.path}</span>
                      </div>
                      <span
                        className={`text-[9px] font-bold px-1.5 py-0.5 rounded flex-shrink-0 ${
                          isSelected ? 'bg-amber-400 text-slate-950' : badge.className
                        }`}
                      >
                        {badge.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Quick XAMPP Guide Card */}
            <div className="mt-2 p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-900 dark:text-amber-200 space-y-1.5">
              <div className="font-bold flex items-center gap-1.5">
                <Server className="w-3.5 h-3.5 text-amber-600" />
                <span>Langkah Cepat XAMPP:</span>
              </div>
              <ol className="list-decimal list-inside space-y-0.5 text-[10px] text-amber-800 dark:text-amber-300">
                <li>
                  Ekstrak ZIP ke <code>htdocs/smk-yapek-gombong</code>
                </li>
                <li>
                  Import <code>database.sql</code> di phpMyAdmin
                </li>
                <li>
                  Logo &amp; ikon sudah siap di <code>assets/</code>, file upload di <code>uploads/</code> (lengkap <code>.htaccess</code> &amp; <code>MANIFEST_MEDIA.json</code>)
                </li>
                <li>
                  Buka <code>http://localhost/smk-yapek-gombong</code>
                </li>
              </ol>
            </div>
          </div>

          {/* Right Column: Code / Visual Asset Viewer (8 cols) */}
          <div className="lg:col-span-8 flex flex-col h-[45vh] lg:h-[65vh] bg-slate-950 text-slate-100">
            {/* Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-slate-900 border-b border-slate-800 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                {selectedFile ? (
                  <Code className="w-4 h-4 text-amber-400 flex-shrink-0" />
                ) : selectedAsset ? (
                  renderAssetIcon(selectedAsset.kind, false)
                ) : null}
                <span className="font-mono font-bold text-amber-300 truncate">
                  {selectedFile?.path || selectedAsset?.path}
                </span>
                <span className="text-[10px] text-slate-400 hidden md:inline truncate">
                  — {selectedFile?.description || selectedAsset?.description}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {selectedAsset?.mimeType === 'image/svg+xml' && selectedAsset.textContent && (
                  <div className="flex items-center rounded-lg bg-slate-800 p-0.5 text-[11px]">
                    <button
                      onClick={() => setAssetViewMode('preview')}
                      className={`px-2 py-0.5 rounded-md flex items-center gap-1 transition ${
                        assetViewMode === 'preview'
                          ? 'bg-amber-400 text-slate-950 font-bold'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      <Eye className="w-3 h-3" />
                      <span>Preview</span>
                    </button>
                    <button
                      onClick={() => setAssetViewMode('code')}
                      className={`px-2 py-0.5 rounded-md flex items-center gap-1 transition ${
                        assetViewMode === 'code'
                          ? 'bg-amber-400 text-slate-950 font-bold'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      <Code className="w-3 h-3" />
                      <span>SVG</span>
                    </button>
                  </div>
                )}

                {activeTextContent !== null && (
                  <button
                    onClick={() => handleCopyText(activeTextContent)}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs flex items-center gap-1 transition"
                    title="Salin Isi ke Clipboard"
                  >
                    {copied ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copied ? 'Tersalin!' : 'Salin'}</span>
                  </button>
                )}

                {selectedAsset?.remoteUrl && (
                  <a
                    href={selectedAsset.remoteUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-300 text-xs flex items-center gap-1 transition"
                    title="Buka URL Asli"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">URL Asli</span>
                  </a>
                )}

                <button
                  onClick={() => {
                    if (selectedFile) handleDownloadSingleFile(selectedFile);
                    else if (selectedAsset) void handleDownloadSingleAsset(selectedAsset);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-blue-600/30 hover:bg-blue-600 text-blue-200 hover:text-white text-xs flex items-center gap-1 transition"
                  title="Unduh Berkas Ini Saja"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Unduh Berkas</span>
                </button>
              </div>
            </div>

            {/* Viewer Body */}
            {selectedFile ? (
              <div className="flex-1 p-4 overflow-auto font-mono text-xs leading-relaxed text-slate-300 selection:bg-amber-500 selection:text-slate-950">
                <pre className="whitespace-pre">
                  <code>{selectedFile.content}</code>
                </pre>
              </div>
            ) : selectedAsset ? (
              selectedAsset.mimeType.startsWith('image/') &&
              selectedAsset.previewUrl &&
              assetViewMode === 'preview' ? (
                <div className="flex-1 overflow-auto p-6 flex flex-col items-center justify-center gap-5 bg-slate-950">
                  <div
                    className="p-6 rounded-2xl border border-slate-800 flex items-center justify-center max-w-full shadow-xl"
                    style={{
                      backgroundImage:
                        'linear-gradient(45deg, #1e293b 25%, transparent 25%), linear-gradient(-45deg, #1e293b 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1e293b 75%), linear-gradient(-45deg, transparent 75%, #1e293b 75%)',
                      backgroundSize: '20px 20px',
                      backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
                      backgroundColor: '#0f172a',
                    }}
                  >
                    {selectedAsset.previewUrl && (
                      <img
                        src={selectedAsset.previewUrl}
                        alt={selectedAsset.description}
                        className="max-h-64 max-w-full object-contain rounded-lg"
                      />
                    )}
                  </div>

                  <div className="w-full max-w-xl grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs bg-slate-900 border border-slate-800 rounded-2xl p-4">
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase">Nama Berkas</span>
                      <span className="font-mono font-bold text-slate-100 break-all">
                        {selectedAsset.name}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase">Sumber</span>
                      <span className="font-semibold text-amber-300">{selectedAsset.sourceLabel}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase">Tipe MIME</span>
                      <span className="font-mono text-slate-200">{selectedAsset.mimeType}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase">Lokasi dalam ZIP</span>
                      <span className="font-mono text-emerald-300 break-all">
                        {selectedAsset.path}
                      </span>
                    </div>
                    {selectedAsset.rasterize && (
                      <div className="sm:col-span-2 pt-1 border-t border-slate-800 text-[11px] text-slate-400">
                        Dirasterisasi otomatis menjadi PNG{' '}
                        <strong className="text-slate-200">
                          {selectedAsset.rasterize.width}×{selectedAsset.rasterize.height} px
                        </strong>{' '}
                        saat proses pengunduhan ZIP.
                      </div>
                    )}
                    {selectedAsset.remoteUrl && (
                      <div className="sm:col-span-2 pt-1 border-t border-slate-800 text-[11px] text-slate-400 break-all">
                        URL asal:{' '}
                        <span className="text-sky-300">{selectedAsset.remoteUrl}</span>
                      </div>
                    )}
                  </div>
                </div>
              ) : selectedAsset.textContent !== undefined ? (
                <div className="flex-1 p-4 overflow-auto font-mono text-xs leading-relaxed text-slate-300 selection:bg-amber-500 selection:text-slate-950">
                  <pre className="whitespace-pre">
                    <code>{selectedAsset.textContent}</code>
                  </pre>
                </div>
              ) : (
                <div className="flex-1 p-6 flex flex-col items-center justify-center gap-4 text-center">
                  <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
                    <FileText className="w-8 h-8 text-amber-400" />
                  </div>
                  <div className="space-y-1 max-w-md">
                    <p className="font-bold text-slate-100">{selectedAsset.name}</p>
                    <p className="text-xs text-slate-400">{selectedAsset.description}</p>
                    <p className="text-[11px] font-mono text-emerald-300">{selectedAsset.path}</p>
                  </div>
                  <button
                    onClick={() => void handleDownloadSingleAsset(selectedAsset)}
                    className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-2 transition"
                  >
                    <Download className="w-4 h-4" />
                    <span>Unduh Lampiran Ini</span>
                  </button>
                </div>
              )
            ) : null}
          </div>
        </div>

        {/* Footer info */}
        <div className="p-3 sm:p-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 dark:text-slate-400 gap-2 bg-slate-50/50 dark:bg-slate-900/50">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
            <span>
              Total paket: <strong>{totalBundleCount} berkas</strong> ({PHP_PROJECT_FILES.length} PHP/SQL •{' '}
              {mediaSummary.logosAndIcons} logo/ikon • {mediaSummary.ornaments} ornamen •{' '}
              {mediaSummary.dataFiles} data/CSV • {mediaSummary.uploaded + mediaSummary.attachments} upload)
            </span>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={handleDownloadAssetsOnlyZip}
              disabled={isZipping}
              className="text-slate-600 dark:text-slate-300 font-semibold hover:underline flex items-center gap-1 disabled:opacity-60"
            >
              <span>Aset &amp; Data Saja</span>
              <Package className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={handleDownloadZip}
              disabled={isZipping}
              className="text-[#0F4374] dark:text-amber-400 font-bold hover:underline flex items-center gap-1 disabled:opacity-60"
            >
              <span>Unduh Paket Lengkap .ZIP</span>
              <Download className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

