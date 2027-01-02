/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * FootBuzz Premium Social Graphics Studio Modal
 *
 * Portrait-first editorial match card studio powered by the native-resolution
 * Canvas 2D renderer (socialGraphicsEngine.ts):
 * - Default export: Ultra-HD Portrait 3072×3840 (4:5) PNG
 * - Formats: Ultra-HD Portrait, Premium Portrait, Story (9:16), Square (1:1), Landscape (16:9)
 * - Optional optimized WebP export alongside lossless PNG
 * - Authentic club crests, competition emblem, dynamic match templates, team colors,
 *   verified highlights & stats, and a scannable QR code pointing strictly to
 *   https://www.footbuzz.in/matches/{slug}
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  Share2,
  Copy,
  Check,
  X,
  Download,
  Link2,
  Loader2,
  AlertTriangle,
  QrCode,
} from 'lucide-react';
import { Match } from '../../types/football';
import { generateMatchShareText } from '../../utils/footballUtils';
import { footballApi } from '../../services/footballApi';
import {
  buildShareGraphicFilename,
  getCanonicalMatchUrl,
} from '../../utils/urlArchitecture';
import {
  SOCIAL_FORMATS,
  resolveGraphicTemplate,
  type SocialFormatKey,
} from '../../utils/socialGraphicsShared';
import { renderMatchGraphic } from '../../utils/socialGraphicsEngine';
import { useApp } from '../../context/AppContext';

interface MatchShareModalProps {
  match: Match | null;
  isOpen: boolean;
  onClose: () => void;
}

const DOWNLOADABLE_FORMATS: SocialFormatKey[] = [
  'ultra-portrait',
  'portrait',
  'story',
  'square',
  'landscape',
];

function getPreviewScale(formatKey: SocialFormatKey): number {
  const spec = SOCIAL_FORMATS[formatKey];
  const longest = Math.max(spec.width, spec.height);
  return Math.min(0.45, Math.max(0.18, 960 / longest));
}

export const MatchShareModal: React.FC<MatchShareModalProps> = ({
  match,
  isOpen,
  onClose,
}) => {
  const { addToast } = useApp();
  const [formatKey, setFormatKey] = useState<SocialFormatKey>('ultra-portrait');
  const [imageFormat, setImageFormat] = useState<'png' | 'webp'>('png');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [missingAssets, setMissingAssets] = useState<string[]>([]);
  const [isDownloading, setIsDownloading] = useState(false);
  const [copiedText, setCopiedText] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const canonicalUrl = useMemo(() => {
    if (!match) return '';
    return getCanonicalMatchUrl(footballApi.getMatchSlug(match));
  }, [match]);

  const templateMeta = useMemo(() => {
    if (!match) return null;
    return resolveGraphicTemplate(match);
  }, [match]);

  const activeSpec = SOCIAL_FORMATS[formatKey];

  // Close cleanly on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  // Render live graphic preview matching the selected format & template
  useEffect(() => {
    if (!isOpen || !match) return;
    let cancelled = false;
    setIsPreviewLoading(true);
    setPreviewError(null);

    renderMatchGraphic(match, {
      formatKey,
      imageFormat: 'png',
      canonicalUrl,
      scale: getPreviewScale(formatKey),
    })
      .then((res) => {
        if (cancelled) return;
        setPreviewUrl(res.dataUrl);
        setMissingAssets(res.missingAssets);
      })
      .catch(() => {
        if (cancelled) return;
        setPreviewError('Could not render preview in this browser.');
      })
      .finally(() => {
        if (!cancelled) setIsPreviewLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, match, formatKey, canonicalUrl]);

  if (!isOpen || !match) return null;

  const shareText = `${generateMatchShareText(match)}\n${canonicalUrl}`;
  const downloadFilename = buildShareGraphicFilename(match, imageFormat, formatKey);
  const hasCrestFallback = missingAssets.some(
    (m) => m.includes('home_crest') || m.includes('away_crest')
  );

  const handleCopyText = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(shareText);
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 2000);
      addToast('Summary Copied', 'Match scorecard summary copied with official link.', 'SUCCESS');
    }
  };

  const handleCopyLink = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(canonicalUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
      addToast('Official Link Copied', 'Canonical footbuzz.in match link copied.', 'SUCCESS');
    }
  };

  const handleDownload = async () => {
    if (isDownloading) return;
    setIsDownloading(true);
    try {
      // Native full-resolution render (scale: 1 — zero upscaling)
      const result = await renderMatchGraphic(match, {
        formatKey,
        imageFormat,
        canonicalUrl,
        scale: 1,
        quality: imageFormat === 'webp' ? 0.92 : 1,
      });

      const actualFilename = buildShareGraphicFilename(match, result.format, formatKey);
      let objectUrl: string | null = null;
      const a = document.createElement('a');

      if (result.blob) {
        objectUrl = URL.createObjectURL(result.blob);
        a.href = objectUrl;
      } else {
        a.href = result.dataUrl;
      }

      a.download = actualFilename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      if (objectUrl) {
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
      }

      setMissingAssets(result.missingAssets);
      addToast(
        'Match Card Exported',
        `Saved ${result.width}×${result.height} ${result.format.toUpperCase()} (${actualFilename})`,
        'SUCCESS'
      );
    } catch {
      addToast('Export Failed', 'Could not generate full-resolution image in this browser.', 'ALERT');
    } finally {
      setIsDownloading(false);
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `${match.homeTeam.name} vs ${match.awayTeam.name} — FootBuzz`,
          text: shareText,
          url: canonicalUrl,
        });
      } catch {
        handleCopyLink();
      }
    } else {
      handleCopyText();
    }
  };

  const aspectBoxClass =
    formatKey === 'story'
      ? 'aspect-[9/16] max-h-[460px]'
      : formatKey === 'square'
      ? 'aspect-square max-h-[400px]'
      : formatKey === 'landscape'
      ? 'aspect-[16/9] w-full'
      : 'aspect-[4/5] max-h-[460px]';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-3 sm:p-5 animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-label="FootBuzz Match Share Studio"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl max-h-[92vh] rounded-3xl bg-[#07111D] border border-slate-700/80 shadow-2xl text-slate-100 overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-800/90 bg-gradient-to-r from-[#050C14] via-[#07201B] to-[#050C14] shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-400">
              <span>Match Card Studio</span>
              {templateMeta && (
                <span className="text-slate-400 hidden sm:inline">
                  &middot; {templateMeta.headline}
                </span>
              )}
            </div>
            <h2 className="text-base sm:text-lg font-black font-display text-white truncate mt-0.5">
              {match.homeTeam.name} vs {match.awayTeam.name}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close share studio"
            className="p-2 rounded-full bg-slate-800/80 hover:bg-slate-700 text-slate-200 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Main Studio Body */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-12">
          {/* Left: Live Rendered Preview */}
          <div className="md:col-span-6 p-5 bg-[#040911] border-b md:border-b-0 md:border-r border-slate-800/80 flex flex-col items-center justify-center gap-3">
            <div
              className={`relative ${aspectBoxClass} mx-auto rounded-2xl overflow-hidden bg-[#07111D] border border-emerald-500/25 shadow-2xl flex items-center justify-center`}
            >
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt={`${match.homeTeam.name} vs ${match.awayTeam.name} ${activeSpec.label} preview`}
                  className={`w-full h-full object-contain transition-opacity duration-200 ${
                    isPreviewLoading ? 'opacity-40' : 'opacity-100'
                  }`}
                />
              ) : previewError ? (
                <div className="p-6 text-center text-xs text-rose-300 max-w-[240px]">
                  {previewError}
                </div>
              ) : (
                <div className="p-6 flex flex-col items-center gap-2 text-xs text-slate-400">
                  <Loader2 className="w-6 h-6 animate-spin text-emerald-400" />
                  <span>Rendering authentic preview…</span>
                </div>
              )}

              {isPreviewLoading && previewUrl && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/30 backdrop-blur-[1px]">
                  <Loader2 className="w-7 h-7 animate-spin text-emerald-400" />
                </div>
              )}
            </div>

            <div className="flex items-center gap-3 text-[11px] font-mono text-slate-400">
              <span>
                {activeSpec.width} × {activeSpec.height} px
              </span>
              <span className="text-slate-600">•</span>
              <span>{activeSpec.aspectLabel}</span>
              <span className="text-slate-600">•</span>
              <span className="inline-flex items-center gap-1 text-emerald-400">
                <QrCode className="w-3 h-3" />
                QR verified
              </span>
            </div>
          </div>

          {/* Right: Export Controls & Canonical Link */}
          <div className="md:col-span-6 p-5 flex flex-col justify-between gap-5">
            <div className="space-y-5">
              {/* Format Selector */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-mono font-bold uppercase tracking-wider text-slate-300">
                    Canvas Format
                  </label>
                  <span className="text-[11px] text-emerald-400 font-medium">
                    Portrait default
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {DOWNLOADABLE_FORMATS.map((key) => {
                    const spec = SOCIAL_FORMATS[key];
                    const active = key === formatKey;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setFormatKey(key)}
                        className={`text-left px-3 py-2.5 rounded-xl border transition-all ${
                          active
                            ? 'bg-emerald-500/15 border-emerald-400/70 text-white shadow-sm'
                            : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-600 hover:text-white'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold truncate">
                            {spec.shortLabel}
                          </span>
                          <span
                            className={`text-[10px] font-mono font-bold ${
                              active ? 'text-emerald-300' : 'text-slate-500'
                            }`}
                          >
                            {spec.aspectLabel}
                          </span>
                        </div>
                        <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                          {spec.width}×{spec.height} px
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* File Type Toggle */}
              <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-900/70 border border-slate-800">
                <div>
                  <div className="text-xs font-bold text-slate-200">File Format</div>
                  <div className="text-[10px] text-slate-400">
                    {imageFormat === 'png'
                      ? 'Lossless sharp typography & crests'
                      : 'Smaller optimized file for mobile sharing'}
                  </div>
                </div>
                <div className="inline-flex rounded-lg bg-slate-950 p-1 border border-slate-800 shrink-0">
                  {(['png', 'webp'] as const).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setImageFormat(fmt)}
                      className={`px-3 py-1 rounded-md text-[11px] font-mono font-bold uppercase transition-colors ${
                        imageFormat === fmt
                          ? 'bg-[#009270] text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {fmt}
                    </button>
                  ))}
                </div>
              </div>

              {/* Honest Missing Asset Notice (only if a club crest was unavailable) */}
              {hasCrestFallback && (
                <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-950/35 border border-amber-500/35 text-amber-200 text-[11px] leading-relaxed">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>
                    An official club crest could not be verified for this fixture, so FootBuzz rendered its branded geometric shield placeholder instead.
                  </span>
                </div>
              )}

              {/* Canonical Match URL */}
              <div className="space-y-1.5">
                <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400 font-bold">
                  Canonical Match Link (QR Target)
                </div>
                <div className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                  <Link2 className="w-4 h-4 text-emerald-400 shrink-0 ml-0.5" />
                  <span className="text-[11px] font-mono text-slate-300 truncate flex-1">
                    {canonicalUrl}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-bold text-white transition-colors shrink-0 flex items-center gap-1"
                  >
                    {copiedLink ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    <span>{copiedLink ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Action Footer */}
            <div className="space-y-2.5 pt-2 border-t border-slate-800/80">
              <button
                type="button"
                onClick={handleDownload}
                disabled={isDownloading}
                className="w-full py-3 rounded-xl bg-[#009270] hover:bg-[#027E60] disabled:opacity-60 text-white text-xs sm:text-sm font-black transition-all shadow-lg flex items-center justify-center gap-2"
              >
                {isDownloading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Rendering {activeSpec.width}×{activeSpec.height}…</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    <span>
                      Download {activeSpec.shortLabel} {imageFormat.toUpperCase()} ({activeSpec.width}×{activeSpec.height})
                    </span>
                  </>
                )}
              </button>

              <div className="text-[10px] font-mono text-slate-500 text-center truncate">
                {downloadFilename}
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleCopyText}
                  className="flex-1 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-bold transition-colors flex items-center justify-center gap-1.5 border border-slate-700/80"
                >
                  {copiedText ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedText ? 'Copied!' : 'Copy Summary'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleNativeShare}
                  className="flex-1 py-2.5 rounded-xl bg-emerald-950/80 hover:bg-emerald-900/80 text-emerald-200 text-xs font-bold transition-colors flex items-center justify-center gap-1.5 border border-emerald-700/60"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share Link</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
