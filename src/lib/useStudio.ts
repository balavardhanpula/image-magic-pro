'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { encodeCanvas, forgetBitmap, getBitmap, isHeic, isSupportedFile, previewBlob } from './codec';
import { forgetRedacted } from './effects';
import { imagesToPdf, isPdf, pdfToImages, sheetToPdf, type PdfOptions, type PdfPage } from './pdf';
import { DEFAULT_SHEET, drawSheet, paperFor, type SheetSettings } from './sheet';
import { registerLogoFromDataUrl } from './logo';
import type { SavedPreset } from './presetStore';
import { readExif } from './exif';
import { uniqueNames } from './format';
import { centredCrop } from './geometry';
import { compose, ensureFonts, processItem, settingsKey } from './pipeline';
import { CROP_RATIOS, type QuickStart } from './presets';
import { DEFAULT_SETTINGS, type FileItem, type Rect, type Redaction, type RedactStyle, type Settings } from './types';

export type ToolId =
  | 'compress'
  | 'resize'
  | 'crop'
  | 'convert'
  | 'rotate'
  | 'redact'
  | 'watermark'
  | 'frame'
  | 'pdf'
  | 'sheet'
  | 'dev'
  | 'privacy'
  | 'presets';

const MAX_FILE_BYTES = 60 * 1024 * 1024;
const MAX_PDF_BYTES = 150 * 1024 * 1024;

function uid() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function useStudio() {
  const [items, setItems] = useState<FileItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [tool, setTool] = useState<ToolId>('compress');
  // Crop and Redact edit the original; "Done" goes back to the tool before, which shows the result.
  const toolBeforeEdit = useRef<ToolId>('compress');
  useEffect(() => {
    if (tool !== 'crop' && tool !== 'redact') toolBeforeEdit.current = tool;
  }, [tool]);
  const finishEdit = useCallback(() => setTool(toolBeforeEdit.current), []);
  const [cropRatioId, setCropRatioId] = useState('free');
  const [exporting, setExporting] = useState<{ done: number; total: number } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [redactStyle, setRedactStyle] = useState<RedactStyle>('blur');
  const [activeRedaction, setActiveRedaction] = useState<string | null>(null);
  const [sheet, setSheet] = useState<SheetSettings>(DEFAULT_SHEET);
  const [pdfOptions, setPdfOptions] = useState<PdfOptions>({ pageSize: 'a4', margin: 'small' });
  const [busy, setBusy] = useState<string | null>(null);
  const keys = useRef(new Map<string, string>());
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const cropRatioRef = useRef(cropRatioId);
  cropRatioRef.current = cropRatioId;

  const patchItem = useCallback((id: string, patch: Partial<FileItem>) => {
    setItems((list) => list.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  }, []);

  const addImagesRef = useRef<(files: File[]) => void>(() => {});

  const addFiles = useCallback((incoming: FileList | File[]) => {
    const files = Array.from(incoming);
    const pdfs = files.filter((f) => isPdf(f));
    const images = files.filter((f) => !isPdf(f));
    if (images.length) addImagesRef.current(images);
    if (!pdfs.length) return;
    (async () => {
      for (const pdf of pdfs) {
        if (pdf.size > MAX_PDF_BYTES) {
          setNotice(`${pdf.name} is over 150 MB, so it was skipped.`);
          continue;
        }
        try {
          setBusy(`Opening ${pdf.name}…`);
          const pages = await pdfToImages(pdf, (done, total) => setBusy(`Opening ${pdf.name}: page ${done} of ${total}`));
          addImagesRef.current(pages);
          setNotice(`Added ${pages.length} page${pages.length === 1 ? '' : 's'} from ${pdf.name}.`);
        } catch (err) {
          setNotice((err as Error).message);
        } finally {
          setBusy(null);
        }
      }
    })();
  }, []);

  const addImages = useCallback(
    (incoming: File[]) => {
      const files = incoming;
      const accepted = files.filter((f) => isSupportedFile(f) && f.size <= MAX_FILE_BYTES);
      const skipped = files.length - accepted.length;
      if (skipped > 0) setNotice(`${skipped} file${skipped > 1 ? 's were' : ' was'} skipped: only images up to 60 MB.`);
      if (!accepted.length) return;

      const fresh: FileItem[] = accepted.map((file) => ({
        id: uid(),
        file,
        name: file.name || 'pasted-image.png',
        size: file.size,
        sourceFormat: file.type || file.name.split('.').pop() || 'image',
        width: 0,
        height: 0,
        previewUrl: isHeic(file) ? '' : URL.createObjectURL(file),
        crop: null,
        redactions: [],
        exif: null,
        status: 'loading',
        output: null,
        error: null,
      }));
      setItems((list) => [...list, ...fresh]);
      setSelectedId((cur) => cur ?? fresh[0].id);

      fresh.forEach(async (item) => {
        try {
          const bitmap = await getBitmap(item.id, item.file);
          const ratio = CROP_RATIOS.find((c) => c.id === cropRatioRef.current)?.ratio ?? null;
          const previewUrl = item.previewUrl || URL.createObjectURL(await previewBlob(bitmap));
          const exif = await readExif(item.file);
          patchItem(item.id, {
            width: bitmap.width,
            height: bitmap.height,
            previewUrl,
            exif,
            crop: ratio ? centredCrop(bitmap.width, bitmap.height, ratio) : null,
            status: 'ready',
          });
        } catch {
          patchItem(item.id, { status: 'error', error: "This image couldn't be opened. It may be damaged or in an unsupported format." });
        }
      });
    },
    [patchItem],
  );
  addImagesRef.current = addImages;

  const remove = useCallback((id: string) => {
    const item = itemsRef.current.find((i) => i.id === id);
    if (item) {
      URL.revokeObjectURL(item.previewUrl);
      if (item.output) URL.revokeObjectURL(item.output.url);
      forgetBitmap(id);
      forgetRedacted(id);
      keys.current.delete(id);
    }
    setItems((list) => {
      const next = list.filter((i) => i.id !== id);
      setSelectedId((cur) => (cur === id ? next[0]?.id ?? null : cur));
      return next;
    });
  }, []);

  const clear = useCallback(() => {
    itemsRef.current.forEach((i) => {
      URL.revokeObjectURL(i.previewUrl);
      if (i.output) URL.revokeObjectURL(i.output.url);
      forgetBitmap(i.id);
      forgetRedacted(i.id);
    });
    keys.current.clear();
    setItems([]);
    setSelectedId(null);
  }, []);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setSettings((s) => ({ ...s, ...patch }));
  }, []);

  const updateWatermark = useCallback((patch: Partial<Settings['watermark']>) => {
    setSettings((s) => ({ ...s, watermark: { ...s.watermark, ...patch } }));
  }, []);

  const updateFrame = useCallback((patch: Partial<Settings['frame']>) => {
    setSettings((s) => ({ ...s, frame: { ...s.frame, ...patch } }));
  }, []);

  const setCrop = useCallback((id: string, crop: Rect | null) => patchItem(id, { crop }), [patchItem]);

  /** Moves an image earlier or later in the queue (sets PDF page order). */
  const moveItem = useCallback((id: string, by: -1 | 1) => {
    setItems((list) => {
      const i = list.findIndex((x) => x.id === id);
      const j = i + by;
      if (i < 0 || j < 0 || j >= list.length) return list;
      const next = list.slice();
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  }, []);

  const setRedactions = useCallback(
    (id: string, redactions: Redaction[]) => patchItem(id, { redactions }),
    [patchItem],
  );

  /** Changes the style of the selected box too, so the panel and the box agree. */
  const chooseRedactStyle = useCallback(
    (style: RedactStyle) => {
      setRedactStyle(style);
      if (!activeRedaction) return;
      setItems((list) =>
        list.map((it) =>
          it.redactions.some((r) => r.id === activeRedaction)
            ? { ...it, redactions: it.redactions.map((r) => (r.id === activeRedaction ? { ...r, style } : r)) }
            : it,
        ),
      );
    },
    [activeRedaction],
  );

  const applyCropRatio = useCallback((ratioId: string) => {
    setCropRatioId(ratioId);
    const ratio = CROP_RATIOS.find((c) => c.id === ratioId)?.ratio ?? null;
    setItems((list) =>
      list.map((it) => (it.width ? { ...it, crop: ratio ? centredCrop(it.width, it.height, ratio) : null } : it)),
    );
  }, []);

  const quickStart = useCallback(
    (qs: QuickStart) => {
      setSettings({ ...DEFAULT_SETTINGS, ...qs.settings });
      applyCropRatio(qs.cropRatio ?? 'free');
      setTool(qs.tool ?? (qs.cropRatio ? 'crop' : 'compress'));
    },
    [applyCropRatio],
  );

  const applyPreset = useCallback(
    async (preset: SavedPreset) => {
      const next = preset.settings;
      if (next.watermark.logoId && preset.logo) {
        try {
          await registerLogoFromDataUrl(preset.logo, next.watermark.logoId);
        } catch {
          setNotice("The preset's logo couldn't be loaded, so the watermark is off.");
          next.watermark = { ...next.watermark, enabled: false };
        }
      }
      setSettings(next);
      applyCropRatio(preset.cropRatio);
      setNotice(`Applied “${preset.name}” to ${itemsRef.current.length || 'new'} image${itemsRef.current.length === 1 ? '' : 's'}.`);
    },
    [applyCropRatio],
  );

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    applyCropRatio('free');
  }, [applyCropRatio]);

  // Live preview: re-process the selected image whenever its inputs change.
  const selected = items.find((i) => i.id === selectedId) ?? null;
  const selectedIndex = selected ? items.indexOf(selected) : -1;
  const previewKey = selected && selected.width > 0 ? settingsKey(selected, settings, selectedIndex) : null;

  useEffect(() => {
    if (!selected || !previewKey || keys.current.get(selected.id) === previewKey) return;
    let cancelled = false;
    const id = selected.id;
    const timer = window.setTimeout(async () => {
      patchItem(id, { status: 'processing' });
      try {
        const current = itemsRef.current.find((i) => i.id === id);
        if (!current) return;
        const output = await processItem(current, settings, selectedIndex);
        if (cancelled) {
          URL.revokeObjectURL(output.url);
          return;
        }
        keys.current.set(id, previewKey);
        const prev = itemsRef.current.find((i) => i.id === id)?.output;
        if (prev) URL.revokeObjectURL(prev.url);
        patchItem(id, { output, status: 'done', error: null });
      } catch (err) {
        if (!cancelled) patchItem(id, { status: 'error', error: (err as Error).message });
      }
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewKey]);

  const exportAll = useCallback(async () => {
    const list = itemsRef.current.filter((i) => i.width > 0);
    if (!list.length) return;
    setExporting({ done: 0, total: list.length });
    const results: { blob: Blob; name: string }[] = [];
    let failed = 0;
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      const index = itemsRef.current.indexOf(item);
      const key = settingsKey(item, settings, index);
      try {
        let output = keys.current.get(item.id) === key ? item.output : null;
        if (!output) {
          output = await processItem(item, settings, index);
          keys.current.set(item.id, key);
          if (item.output) URL.revokeObjectURL(item.output.url);
          patchItem(item.id, { output, status: 'done', error: null });
        }
        results.push({ blob: output.blob, name: output.name });
      } catch (err) {
        failed += 1;
        patchItem(item.id, { status: 'error', error: (err as Error).message });
      }
      setExporting({ done: i + 1, total: list.length });
    }
    try {
      if (results.length === 1) {
        download(results[0].blob, results[0].name);
      } else if (results.length > 1) {
        const { default: JSZip } = await import('jszip');
        const zip = new JSZip();
        const names = uniqueNames(results.map((r) => r.name));
        results.forEach((r, i) => zip.file(names[i], r.blob));
        const blob = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
        download(blob, `image-magic-pro-${results.length}-images.zip`);
      }
      setNotice(failed ? `${failed} image${failed > 1 ? 's' : ''} couldn't be processed. The rest were downloaded.` : null);
    } finally {
      setExporting(null);
    }
  }, [settings, patchItem]);

  const downloadOne = useCallback((id: string) => {
    const item = itemsRef.current.find((i) => i.id === id);
    if (item?.output) download(item.output.blob, item.output.name);
  }, []);

  /** The image with every edit applied, at full size. */
  const renderEdited = useCallback(
    async (item: FileItem, fill: string | null) => {
      const bitmap = await getBitmap(item.id, item.file);
      await ensureFonts(settings);
      return compose(bitmap, item, settings, 1, fill);
    },
    [settings],
  );

  const updateSheet = useCallback((patch: Partial<SheetSettings>) => setSheet((s) => ({ ...s, ...patch })), []);
  const updatePdfOptions = useCallback((patch: Partial<PdfOptions>) => setPdfOptions((s) => ({ ...s, ...patch })), []);

  const exportPdf = useCallback(async () => {
    const list = itemsRef.current.filter((i) => i.width > 0);
    if (!list.length) return;
    const keepPng = settings.format === 'png';
    try {
      const pages: PdfPage[] = [];
      for (let i = 0; i < list.length; i++) {
        setBusy(`Making PDF: page ${i + 1} of ${list.length}`);
        const canvas = await renderEdited(list[i], keepPng ? null : '#ffffff');
        const blob = await encodeCanvas(canvas, keepPng ? 'png' : 'jpeg', settings.quality, 0);
        pages.push({ bytes: new Uint8Array(await blob.arrayBuffer()), kind: keepPng ? 'png' : 'jpeg', width: canvas.width, height: canvas.height });
      }
      setBusy('Saving PDF…');
      const first = list[0].name.replace(/\.[^.]+$/, '').replace(/-page-\d+$/, '');
      const name = list.length === 1 ? first : `${first || 'images'}-and-${list.length - 1}-more`;
      const pdf = await imagesToPdf(pages, pdfOptions, name);
      download(pdf, `${name}.pdf`);
      setNotice(`Saved a ${list.length}-page PDF (${(pdf.size / 1024 / 1024).toFixed(pdf.size > 1024 * 1024 ? 1 : 2)} MB).`);
    } catch (err) {
      setNotice(`The PDF couldn't be made: ${(err as Error).message}`);
    } finally {
      setBusy(null);
    }
  }, [settings, pdfOptions, renderEdited]);

  const exportSheet = useCallback(
    async (kind: 'jpeg' | 'pdf') => {
      const item = itemsRef.current.find((i) => i.id === selectedId);
      if (!item || !item.width) return;
      try {
        setBusy('Making the photo sheet…');
        const photo = await renderEdited(item, '#ffffff');
        const canvas = drawSheet(photo, sheet);
        const jpeg = await encodeCanvas(canvas, 'jpeg', 95, 0);
        const base = item.name.replace(/\.[^.]+$/, '');
        const { paper, size, widthMm, heightMm } = paperFor(sheet);
        const label = `${base}-${size.id}-on-${paper.id}`;
        if (kind === 'jpeg') download(jpeg, `${label}.jpg`);
        else download(await sheetToPdf(new Uint8Array(await jpeg.arrayBuffer()), widthMm, heightMm), `${label}.pdf`);
      } catch (err) {
        setNotice(`The sheet couldn't be made: ${(err as Error).message}`);
      } finally {
        setBusy(null);
      }
    },
    [selectedId, sheet, renderEdited],
  );

  // Notices clear themselves so they never sit on top of the work.
  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 6000);
    return () => window.clearTimeout(t);
  }, [notice]);

  // Paste from clipboard anywhere on the page.
  useEffect(() => {
    function onPaste(e: ClipboardEvent) {
      const files = Array.from(e.clipboardData?.files ?? []).filter(isSupportedFile);
      if (files.length) {
        e.preventDefault();
        addFiles(files);
      }
    }
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [addFiles]);

  return {
    items,
    selected,
    selectedIndex,
    settings,
    tool,
    cropRatioId,
    exporting,
    notice,
    setNotice,
    setTool,
    finishEdit,
    select: setSelectedId,
    addFiles,
    remove,
    clear,
    updateSettings,
    updateWatermark,
    updateFrame,
    setCrop,
    moveItem,
    setRedactions,
    redactStyle,
    chooseRedactStyle,
    activeRedaction,
    setActiveRedaction,
    applyPreset,
    resetSettings,
    busy,
    setBusy,
    sheet,
    updateSheet,
    pdfOptions,
    updatePdfOptions,
    exportPdf,
    exportSheet,
    renderEdited,
    applyCropRatio,
    quickStart,
    exportAll,
    downloadOne,
  };
}

export type Studio = ReturnType<typeof useStudio>;
