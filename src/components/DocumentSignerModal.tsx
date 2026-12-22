import React, { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { PDFDocument } from 'pdf-lib';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSignature,
  FileText,
  Maximize2,
  Minimize2,
  Move,
  Printer,
  Scale,
  ShieldCheck,
  Stamp,
  Trash2,
  Upload,
  X
} from 'lucide-react';
import { Document, DocumentPlacement, FirmSettings, SignatureRequest, StampPreset, User, UserRole } from '../types';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface RenderedPdfPage {
  pageNumber: number;
  dataUrl: string;
  width: number;
  height: number;
}

interface DocumentSignerModalProps {
  doc: Document;
  currentUser: User | null;
  firmSettings: FirmSettings;
  onUpdateFirmSettings: (settings: FirmSettings) => Promise<void> | void;
  initialSigningMode?: boolean;
  signatureRequest?: SignatureRequest | null;
  onSignatureRequestSigned?: (updatedDoc: Document, request: SignatureRequest) => void;
  onClose: () => void;
  onSaved: (updatedDoc: Document) => void;
  onLogDownload: (doc: Document) => void;
  formatDocSize: (bytes: number) => string;
  getDocCategoryLabel: (category: Document['category']) => string;
  decodeTextDataUrl: (url: string) => string;
  generateMockDocText: (doc: Document) => string;
}

const STAMP_TYPE_OPTIONS = [
  "RECEIVED",
  "ACCEPTED",
  "AGREED",
  "APPROVED",
  "CERTIFIED TRUE COPY",
  "CUSTOM"
] as const;

const dataUrlToUint8Array = (dataUrl: string): Uint8Array => {
  const base64 = dataUrl.split(',')[1] || '';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
};

const loadImageElement = (src: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });

const rasterizeImageToPng = async (src: string): Promise<{ dataUrl: string; bytes: Uint8Array; aspectRatio: number }> => {
  const img = await loadImageElement(src);
  const width = Math.max(img.naturalWidth || 320, 120);
  const height = Math.max(img.naturalHeight || 160, 60);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
  }
  const pngDataUrl = canvas.toDataURL('image/png');
  return {
    dataUrl: pngDataUrl,
    bytes: dataUrlToUint8Array(pngDataUrl),
    aspectRatio: width / height
  };
};

export const DocumentSignerModal: React.FC<DocumentSignerModalProps> = ({
  doc,
  currentUser,
  firmSettings,
  onUpdateFirmSettings,
  initialSigningMode = false,
  signatureRequest = null,
  onSignatureRequestSigned,
  onClose,
  onSaved,
  onLogDownload,
  formatDocSize,
  getDocCategoryLabel,
  decodeTextDataUrl,
  generateMockDocText
}) => {
  const isSuperAdmin = currentUser?.role === UserRole.SUPER_ADMIN;
  const isInvitedSigner = Boolean(
    signatureRequest &&
    signatureRequest.status === "PENDING" &&
    signatureRequest.signeeId === currentUser?.id
  );
  const canSign = isSuperAdmin || isInvitedSigner;
  const canEditPlacement = (placement: DocumentPlacement) =>
    isSuperAdmin || (isInvitedSigner && placement.signerId === currentUser?.id);

  const [signingMode, setSigningMode] = useState<boolean>(Boolean(initialSigningMode && canSign));
  const [mobileToolsOpen, setMobileToolsOpen] = useState<boolean>(Boolean(initialSigningMode && canSign));
  const [previewMode, setPreviewMode] = useState<"FILE" | "CERTIFICATE">(doc.contentUrl ? "FILE" : "CERTIFICATE");

  const [pdfPages, setPdfPages] = useState<RenderedPdfPage[]>([]);
  const [pdfLoading, setPdfLoading] = useState<boolean>(false);
  const [pdfError, setPdfError] = useState<string>("");
  const [activePage, setActivePage] = useState<number>(1);

  const [placements, setPlacements] = useState<DocumentPlacement[]>(doc.placements || []);
  const [selectedPlacementId, setSelectedPlacementId] = useState<string | null>(null);

  // Super Admin uploaded signature & stamp states
  const [sessionSignatureUrl, setSessionSignatureUrl] = useState<string>(isInvitedSigner ? "" : (firmSettings.signatureUrl || ""));
  const [typedSignatureName, setTypedSignatureName] = useState<string>(currentUser?.name || "");
  const [selectedStampType, setSelectedStampType] = useState<string>("RECEIVED");
  const [customStampLabel, setCustomStampLabel] = useState<string>("");
  const [activeStampImageUrl, setActiveStampImageUrl] = useState<string>("");

  const [saving, setSaving] = useState<boolean>(false);
  const [saveError, setSaveError] = useState<string>("");
  const [saveSuccess, setSaveSuccess] = useState<string>("");

  const pageContainerRefs = useRef<Record<number, HTMLDivElement | null>>({});

  // Pointer drag/resize interaction state
  const [interaction, setInteraction] = useState<{
    id: string;
    mode: "drag" | "resize";
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    containerWidth: number;
    containerHeight: number;
  } | null>(null);

  useEffect(() => {
    setPlacements(doc.placements || []);
    setSelectedPlacementId(null);
    setSaveError("");
    setSaveSuccess("");
    setActivePage(1);
    setPreviewMode(doc.contentUrl ? "FILE" : "CERTIFICATE");
  }, [doc.id]);

  useEffect(() => {
    if (!isInvitedSigner && firmSettings.signatureUrl && !sessionSignatureUrl) {
      setSessionSignatureUrl(firmSettings.signatureUrl);
    }
  }, [firmSettings.signatureUrl, isInvitedSigner]);

  const savedStamps: StampPreset[] = Array.isArray(firmSettings.stamps) ? firmSettings.stamps : [];

  const resolvedStampLabel =
    selectedStampType === "CUSTOM"
      ? (customStampLabel.trim().toUpperCase() || "CUSTOM STAMP")
      : selectedStampType;

  // Match saved stamp for selected type when switching selector
  useEffect(() => {
    const match = savedStamps.find(s => s.label.toUpperCase() === resolvedStampLabel.toUpperCase());
    if (match) {
      setActiveStampImageUrl(match.imageUrl);
    }
  }, [selectedStampType, firmSettings.stamps]);

  // Render PDF pages to images so overlays align accurately on laptop & phone
  useEffect(() => {
    let cancelled = false;
    const renderPdf = async () => {
      if (!doc.contentUrl || !doc.contentUrl.startsWith("data:application/pdf")) {
        setPdfPages([]);
        setPdfError("");
        return;
      }
      setPdfLoading(true);
      setPdfError("");
      try {
        const bytes = dataUrlToUint8Array(doc.contentUrl);
        const loadingTask = pdfjsLib.getDocument({ data: bytes });
        const pdf = await loadingTask.promise;
        const pages: RenderedPdfPage[] = [];
        for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
          const page = await pdf.getPage(pageNum);
          const viewport = page.getViewport({ scale: 1.5 });
          const canvas = document.createElement('canvas');
          canvas.width = Math.floor(viewport.width);
          canvas.height = Math.floor(viewport.height);
          const ctx = canvas.getContext('2d');
          if (ctx) {
            await page.render({ canvasContext: ctx, viewport, canvas }).promise;
          }
          pages.push({
            pageNumber: pageNum,
            dataUrl: canvas.toDataURL('image/png'),
            width: canvas.width,
            height: canvas.height
          });
        }
        if (!cancelled) {
          setPdfPages(pages);
        }
      } catch (err) {
        if (!cancelled) {
          console.error("PDF preview render error:", err);
          setPdfError("Unable to render inline PDF pages for this file.");
        }
      } finally {
        if (!cancelled) setPdfLoading(false);
      }
    };
    renderPdf();
    return () => {
      cancelled = true;
    };
  }, [doc.id, doc.contentUrl]);

  // Pointer drag & resize handling (mouse + touch)
  useEffect(() => {
    if (!interaction) return;

    const handlePointerMove = (e: PointerEvent) => {
      e.preventDefault();
      const dxPct = ((e.clientX - interaction.startClientX) / interaction.containerWidth) * 100;
      const dyPct = ((e.clientY - interaction.startClientY) / interaction.containerHeight) * 100;

      setPlacements(prev =>
        prev.map(p => {
          if (p.id !== interaction.id) return p;
          if (interaction.mode === "drag") {
            const nextX = Math.max(0, Math.min(100 - p.widthPct, interaction.origX + dxPct));
            const nextY = Math.max(0, Math.min(100 - p.heightPct, interaction.origY + dyPct));
            return { ...p, xPct: Number(nextX.toFixed(2)), yPct: Number(nextY.toFixed(2)) };
          } else {
            const nextW = Math.max(6, Math.min(100 - p.xPct, interaction.origW + dxPct));
            const nextH = Math.max(4, Math.min(100 - p.yPct, interaction.origH + dyPct));
            return { ...p, widthPct: Number(nextW.toFixed(2)), heightPct: Number(nextH.toFixed(2)) };
          }
        })
      );
    };

    const handlePointerUp = () => {
      setInteraction(null);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: false });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [interaction]);

  const startInteraction = (
    e: React.PointerEvent,
    placement: DocumentPlacement,
    mode: "drag" | "resize"
  ) => {
    if (!canSign || !signingMode || !canEditPlacement(placement)) return;
    e.stopPropagation();
    e.preventDefault();
    const container = pageContainerRefs.current[placement.page];
    if (!container) return;
    const rect = container.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    setSelectedPlacementId(placement.id);
    setInteraction({
      id: placement.id,
      mode,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: placement.xPct,
      origY: placement.yPct,
      origW: placement.widthPct,
      origH: placement.heightPct,
      containerWidth: rect.width,
      containerHeight: rect.height
    });
  };

  const isPngImageFile = (file: File) =>
    file.type === "image/png" || file.name.toLowerCase().endsWith(".png");

  const createTypedSignatureDataUrl = (): string | null => {
    const name = typedSignatureName.trim();
    if (!name) return null;
    const canvas = document.createElement("canvas");
    canvas.width = 720;
    canvas.height = 220;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#0f172a";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "italic 76px 'Segoe Script', 'Brush Script MT', cursive";
    ctx.fillText(name, canvas.width / 2, canvas.height / 2, canvas.width - 40);
    return canvas.toDataURL("image/png");
  };

  const handleTypedSignature = () => {
    const dataUrl = createTypedSignatureDataUrl();
    if (!dataUrl) {
      setSaveError("Type your full name first to create an electronic signature.");
      return;
    }
    setSessionSignatureUrl(dataUrl);
    setSaveError("");
  };

  const handleUploadSignatureFile = (file: File) => {
    setSaveError("");
    if (!isPngImageFile(file)) {
      setSaveError("Only PNG (.png) format is accepted for the Advocate Signature.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      if (!dataUrl.startsWith("data:image/png")) {
        setSaveError("Only PNG (.png) format is accepted for the Advocate Signature.");
        return;
      }
      setSessionSignatureUrl(dataUrl);
      if (isSuperAdmin) {
        onUpdateFirmSettings({
          ...firmSettings,
          signatureUrl: dataUrl
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUploadStampFile = (file: File) => {
    setSaveError("");
    if (!isPngImageFile(file)) {
      setSaveError("Only PNG (.png) format is accepted for the Stamp.");
      return;
    }
    const labelToSave = resolvedStampLabel;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      if (!dataUrl.startsWith("data:image/png")) {
        setSaveError("Only PNG (.png) format is accepted for the Stamp.");
        return;
      }
      setActiveStampImageUrl(dataUrl);
      const existing = savedStamps.filter(s => s.label.toUpperCase() !== labelToSave.toUpperCase());
      const newStamp: StampPreset = {
        id: "stp_" + Math.random().toString(36).substring(2, 9),
        label: labelToSave,
        imageUrl: dataUrl,
        uploadedAt: new Date().toISOString()
      };
      onUpdateFirmSettings({
        ...firmSettings,
        stampUrl: dataUrl,
        stamps: [newStamp, ...existing]
      });
    };
    reader.readAsDataURL(file);
  };

  const handleDeleteSavedStamp = (stampId: string) => {
    const updatedStamps = savedStamps.filter(s => s.id !== stampId);
    onUpdateFirmSettings({
      ...firmSettings,
      stamps: updatedStamps
    });
  };

  const insertSignatureOnPage = async (imgUrl: string) => {
    if (!imgUrl || !canSign) return;
    setSaveError("");
    let widthPct = 24;
    let heightPct = 10;
    try {
      const img = await loadImageElement(imgUrl);
      const ratio = (img.naturalWidth || 240) / Math.max(img.naturalHeight || 100, 1);
      heightPct = Math.max(5, Math.min(22, Number((widthPct / ratio * 0.72).toFixed(2))));
    } catch {
      // keep fallback proportions
    }

    const existingCountOnPage = placements.filter(p => p.page === activePage).length;
    const offset = (existingCountOnPage % 4) * 4;
    const newItem: DocumentPlacement = {
      id: "plc_" + Math.random().toString(36).substring(2, 9),
      kind: "SIGNATURE",
      label: isInvitedSigner ? `${currentUser?.name || "Signee"} Signature` : "Advocate Signature",
      imageUrl: imgUrl,
      page: activePage,
      xPct: Math.min(70, 12 + offset),
      yPct: Math.min(82, 68 - offset),
      widthPct,
      heightPct,
      signerId: isInvitedSigner ? currentUser?.id : undefined,
      signerName: isInvitedSigner ? currentUser?.name : undefined
    };
    setPlacements(prev => [...prev, newItem]);
    setSelectedPlacementId(newItem.id);
    setMobileToolsOpen(false);
  };

  const insertStampOnPage = async (imgUrl: string, label: string) => {
    if (!imgUrl || !isSuperAdmin) return;
    setSaveError("");
    let widthPct = 20;
    let heightPct = 14;
    try {
      const img = await loadImageElement(imgUrl);
      const ratio = (img.naturalWidth || 200) / Math.max(img.naturalHeight || 200, 1);
      heightPct = Math.max(6, Math.min(28, Number((widthPct / ratio * 0.72).toFixed(2))));
    } catch {
      // keep fallback proportions
    }

    const existingCountOnPage = placements.filter(p => p.page === activePage).length;
    const offset = (existingCountOnPage % 4) * 4;
    const newItem: DocumentPlacement = {
      id: "plc_" + Math.random().toString(36).substring(2, 9),
      kind: "STAMP",
      label,
      imageUrl: imgUrl,
      page: activePage,
      xPct: Math.min(72, 62 - offset),
      yPct: Math.min(80, 65 - offset),
      widthPct,
      heightPct
    };
    setPlacements(prev => [...prev, newItem]);
    setSelectedPlacementId(newItem.id);
    setMobileToolsOpen(false);
  };

  const adjustSelectedSize = (delta: number) => {
    if (!selectedPlacementId) return;
    const target = placements.find(p => p.id === selectedPlacementId);
    if (target && !canEditPlacement(target)) return;
    setPlacements(prev =>
      prev.map(p => {
        if (p.id !== selectedPlacementId) return p;
        const factor = 1 + delta;
        const nextW = Math.max(6, Math.min(100 - p.xPct, Number((p.widthPct * factor).toFixed(2))));
        const nextH = Math.max(4, Math.min(100 - p.yPct, Number((p.heightPct * factor).toFixed(2))));
        return { ...p, widthPct: nextW, heightPct: nextH };
      })
    );
  };

  const removePlacement = (id: string) => {
    const target = placements.find(p => p.id === id);
    if (target && !canEditPlacement(target)) return;
    setPlacements(prev => prev.filter(p => p.id !== id));
    if (selectedPlacementId === id) setSelectedPlacementId(null);
  };

  const buildSignedContentUrl = async (items: DocumentPlacement[]): Promise<string | undefined> => {
    if (!doc.contentUrl || items.length === 0) return undefined;

    try {
      if (doc.contentUrl.startsWith("data:application/pdf")) {
        const pdfBytes = dataUrlToUint8Array(doc.contentUrl);
        const pdfDoc = await PDFDocument.load(pdfBytes);
        const totalPages = pdfDoc.getPageCount();

        for (const item of items) {
          const pageIndex = Math.max(0, Math.min(totalPages - 1, (item.page || 1) - 1));
          const pdfPage = pdfDoc.getPage(pageIndex);
          const { width, height } = pdfPage.getSize();
          const { bytes } = await rasterizeImageToPng(item.imageUrl);
          const embedded = await pdfDoc.embedPng(bytes);

          const drawW = (item.widthPct / 100) * width;
          const drawH = (item.heightPct / 100) * height;
          const drawX = (item.xPct / 100) * width;
          const drawY = height - ((item.yPct + item.heightPct) / 100) * height;

          pdfPage.drawImage(embedded, {
            x: drawX,
            y: drawY,
            width: drawW,
            height: drawH
          });
        }

        return await pdfDoc.saveAsBase64({ dataUri: true });
      }

      if (doc.contentUrl.startsWith("data:image")) {
        const baseImg = await loadImageElement(doc.contentUrl);
        const canvas = document.createElement('canvas');
        canvas.width = baseImg.naturalWidth || 1200;
        canvas.height = baseImg.naturalHeight || 900;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(baseImg, 0, 0, canvas.width, canvas.height);
          for (const item of items) {
            const overlayImg = await loadImageElement(item.imageUrl);
            const drawX = (item.xPct / 100) * canvas.width;
            const drawY = (item.yPct / 100) * canvas.height;
            const drawW = (item.widthPct / 100) * canvas.width;
            const drawH = (item.heightPct / 100) * canvas.height;
            ctx.drawImage(overlayImg, drawX, drawY, drawW, drawH);
          }
        }
        return canvas.toDataURL('image/png');
      }
    } catch (err) {
      console.error("Error flattening signed document output:", err);
    }
    return undefined;
  };

  const handleSaveSignedDocument = async () => {
    if (!currentUser || !canSign) return;

    const myPlacements = isInvitedSigner
      ? placements.filter(p => p.kind === "SIGNATURE" && canEditPlacement(p))
      : placements;
    if (myPlacements.length === 0) {
      setSaveError(isInvitedSigner
        ? "Please create and place your electronic signature on the document first."
        : "Please upload and place at least one signature or stamp on the document first.");
      return;
    }

    setSaving(true);
    setSaveError("");
    setSaveSuccess("");

    try {
      const signedContentUrl = await buildSignedContentUrl(placements);
      const stampLabels = Array.from(
        new Set(placements.filter(p => p.kind === "STAMP" && p.label).map(p => p.label as string))
      ).join(", ");

      const endpoint = isInvitedSigner && signatureRequest
        ? `/api/signature-requests/token/${signatureRequest.token}/sign`
        : `/api/documents/${doc.id}/sign`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': currentUser.id
        },
        body: JSON.stringify({
          placements: myPlacements,
          stampLabel: stampLabels,
          signedContentUrl
        })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSaveError(data.error || "Unable to save the signed document.");
        return;
      }

      setSaveSuccess(isInvitedSigner
        ? "Your electronic signature has been submitted and the signed copy saved."
        : "Signature and stamp placements saved onto the document.");
      setSigningMode(false);
      setSelectedPlacementId(null);
      if (isInvitedSigner && signatureRequest && onSignatureRequestSigned) {
        onSignatureRequestSigned(data.document, data.request);
      } else {
        onSaved(isInvitedSigner ? data.document : data);
      }
    } catch {
      setSaveError("Network error while saving signed document.");
    } finally {
      setSaving(false);
    }
  };

  const renderOverlaysForPage = (pageNum: number) => {
    const pageOverlays = placements.filter(p => (p.page || 1) === pageNum);
    return pageOverlays.map(item => {
      const editable = canSign && signingMode && canEditPlacement(item);
      const isSelected = editable && selectedPlacementId === item.id;
      return (
        <div
          key={item.id}
          onPointerDown={(e) => {
            if (editable) startInteraction(e, item, "drag");
          }}
          style={{
            left: `${item.xPct}%`,
            top: `${item.yPct}%`,
            width: `${item.widthPct}%`,
            height: `${item.heightPct}%`,
            touchAction: editable ? 'none' : 'auto'
          }}
          className={`absolute select-none group ${
            editable
              ? `cursor-move ${
                  isSelected
                    ? 'ring-2 ring-brand-gold bg-brand-gold/10 z-30 shadow-md'
                    : 'ring-1 ring-dashed ring-brand-blue/60 hover:ring-brand-gold z-20'
                }`
              : 'pointer-events-none z-10'
          }`}
        >
          <img
            src={item.imageUrl}
            alt={item.label || item.kind}
            draggable={false}
            className="w-full h-full object-contain pointer-events-none select-none"
            referrerPolicy="no-referrer"
          />

          {editable && (
            <>
              {/* Tag Pill */}
              <span className="absolute -top-5 left-0 px-1.5 py-0.5 rounded bg-brand-blue text-brand-gold text-[9px] font-mono font-bold whitespace-nowrap shadow">
                {item.kind === "STAMP"
                  ? `STAMP: ${item.label || "STAMP"}`
                  : item.signerName
                    ? `SIGNATURE: ${item.signerName}`
                    : "SIGNATURE"}
              </span>

              {/* Quick delete button */}
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  removePlacement(item.id);
                }}
                title="Remove from document"
                className="absolute -top-2.5 -right-2.5 w-6 h-6 rounded-full bg-rose-600 text-white flex items-center justify-center shadow-md cursor-pointer hover:bg-rose-700"
              >
                <X className="w-3.5 h-3.5" />
              </button>

              {/* Corner Resize Handle (touch & mouse friendly) */}
              <div
                onPointerDown={(e) => startInteraction(e, item, "resize")}
                title="Drag to resize"
                style={{ touchAction: 'none' }}
                className="absolute -bottom-2.5 -right-2.5 w-6 h-6 rounded-full bg-brand-gold border-2 border-brand-blue text-brand-blue flex items-center justify-center shadow-md cursor-nwse-resize"
              >
                <Maximize2 className="w-3 h-3" />
              </div>
            </>
          )}
        </div>
      );
    });
  };

  const selectedPlacement = placements.find(p => p.id === selectedPlacementId) || null;
  const totalPages = doc.contentUrl?.startsWith("data:application/pdf") ? Math.max(1, pdfPages.length) : 1;
  const downloadHref = doc.signedContentUrl || doc.contentUrl || `data:text/plain;charset=utf-8,${encodeURIComponent(generateMockDocText(doc))}`;
  const downloadFilename = doc.signedContentUrl && doc.contentUrl?.startsWith("data:image")
    ? doc.name.replace(/\.[^/.]+$/, "") + "_signed.png"
    : doc.name;

  return (
    <div className="fixed inset-0 bg-black/85 backdrop-blur-xs z-[60] flex items-center justify-center p-0 sm:p-4">
      <div className="bg-white sm:rounded-xl shadow-2xl w-full max-w-6xl h-full sm:h-[92vh] overflow-hidden font-sans flex flex-col">
        {/* Top Modal Header */}
        <div className="px-4 py-3 border-b border-slate-200 bg-brand-blue text-white flex flex-wrap justify-between items-center gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <FileText className="w-5 h-5 text-brand-gold shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] text-brand-gold uppercase tracking-wider font-mono">
                  {signingMode
                    ? (isInvitedSigner ? "Requested Electronic Signature" : "Super Admin Signing & Stamping")
                    : "Document Preview"}
                </span>
                <span className="text-[10px] bg-white/10 px-1.5 py-0.5 rounded font-mono">v{doc.version}</span>
                {doc.digitalSignedBy ? (
                  <span className="text-[10px] bg-emerald-500/20 text-emerald-200 px-1.5 py-0.5 rounded font-semibold">
                    Signed by {doc.digitalSignedBy}{doc.stampLabel ? ` • ${doc.stampLabel}` : ""}
                  </span>
                ) : signatureRequest ? (
                  <span className="text-[10px] bg-sky-500/20 text-sky-200 px-1.5 py-0.5 rounded font-semibold">
                    Signature requested by {signatureRequest.requesterName}
                  </span>
                ) : (
                  <span className="text-[10px] bg-amber-500/20 text-amber-200 px-1.5 py-0.5 rounded font-semibold">
                    Pending Super Admin Signature
                  </span>
                )}
              </div>
              <h4 className="text-xs sm:text-sm font-bold truncate">{doc.name}</h4>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {canSign && (
              <button
                type="button"
                onClick={() => {
                  const next = !signingMode;
                  setSigningMode(next);
                  setMobileToolsOpen(next);
                  setSelectedPlacementId(null);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  signingMode
                    ? "bg-brand-gold text-brand-blue"
                    : "bg-white/10 hover:bg-white/20 text-brand-gold border border-brand-gold/40"
                }`}
              >
                <FileSignature className="w-3.5 h-3.5" />
                <span>
                  {signingMode
                    ? "Exit Signing Mode"
                    : isInvitedSigner
                      ? "Sign Requested Document"
                      : (doc.digitalSignedBy ? "Place / Update Stamp" : "Sign & Stamp")}
                </span>
              </button>
            )}
            <button onClick={onClose} className="p-1 text-slate-300 hover:text-white cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* View Mode Sub-Bar */}
        <div className="px-4 py-2 bg-slate-100 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            {doc.contentUrl && (
              <>
                <button
                  type="button"
                  onClick={() => setPreviewMode("FILE")}
                  className={`px-3 py-1 rounded-md font-semibold cursor-pointer ${
                    previewMode === "FILE" ? "bg-brand-blue text-white" : "bg-white text-slate-600 border border-slate-200"
                  }`}
                >
                  Document File
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode("CERTIFICATE")}
                  className={`px-3 py-1 rounded-md font-semibold cursor-pointer ${
                    previewMode === "CERTIFICATE" ? "bg-brand-blue text-white" : "bg-white text-slate-600 border border-slate-200"
                  }`}
                >
                  Vault Record Sheet
                </button>
              </>
            )}

            {canSign && signingMode && (
              <button
                type="button"
                onClick={() => setMobileToolsOpen(prev => !prev)}
                className="lg:hidden px-3 py-1 rounded-md font-bold bg-brand-gold text-brand-blue flex items-center gap-1.5 cursor-pointer"
              >
                <Stamp className="w-3.5 h-3.5" />
                <span>{mobileToolsOpen ? "Hide Upload Tools" : "Upload Signature / Stamp"}</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-3 text-[11px] text-slate-500">
            {totalPages > 1 && (
              <div className="flex items-center gap-1.5">
                <span className="font-medium text-slate-600">Target Page:</span>
                <select
                  value={activePage}
                  onChange={(e) => setActivePage(Number(e.target.value))}
                  className="px-2 py-0.5 bg-white border border-slate-200 rounded text-xs font-mono text-brand-blue"
                >
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
                    <option key={p} value={p}>Page {p} of {totalPages}</option>
                  ))}
                </select>
              </div>
            )}
            <span className="font-mono">{formatDocSize(doc.size)}</span>
          </div>
        </div>

        {/* Status / Error Alerts */}
        {(saveError || saveSuccess) && (
          <div className={`px-4 py-2 text-xs flex items-center justify-between gap-2 shrink-0 border-b ${
            saveError ? "bg-rose-50 border-rose-200 text-rose-800" : "bg-emerald-50 border-emerald-200 text-emerald-800"
          }`}>
            <div className="flex items-center gap-2 font-medium">
              {saveError ? <AlertTriangle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0" />}
              <span>{saveError || saveSuccess}</span>
            </div>
            <button onClick={() => { setSaveError(""); setSaveSuccess(""); }} className="cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Selected Overlay Fine-Tune Bar (especially helpful on phone touchscreens) */}
        {canSign && signingMode && selectedPlacement && (
          <div className="px-4 py-2 bg-amber-50 border-b border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
            <div className="flex items-center gap-2 text-amber-900 font-semibold">
              <Move className="w-3.5 h-3.5 text-amber-700" />
              <span>
                Selected: {selectedPlacement.kind === "STAMP" ? `${selectedPlacement.label || "Stamp"}` : "Signature"} (Page {selectedPlacement.page}) — Drag box to position or drag gold corner to resize
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => adjustSelectedSize(-0.12)}
                className="px-2.5 py-1 bg-white border border-amber-300 rounded font-bold text-amber-900 flex items-center gap-1 cursor-pointer hover:bg-amber-100"
              >
                <Minimize2 className="w-3 h-3" /> Smaller
              </button>
              <button
                type="button"
                onClick={() => adjustSelectedSize(0.14)}
                className="px-2.5 py-1 bg-white border border-amber-300 rounded font-bold text-amber-900 flex items-center gap-1 cursor-pointer hover:bg-amber-100"
              >
                <Maximize2 className="w-3 h-3" /> Larger
              </button>
              <button
                type="button"
                onClick={() => removePlacement(selectedPlacement.id)}
                className="px-2.5 py-1 bg-rose-600 text-white rounded font-bold flex items-center gap-1 cursor-pointer hover:bg-rose-700"
              >
                <Trash2 className="w-3 h-3" /> Remove
              </button>
            </div>
          </div>
        )}

        {/* Main Workspace: Document Canvas + Super Admin Signing Studio */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          {/* Super Admin Upload & Insert Panel (ONLY visible to SUPER_ADMIN in signing mode) */}
          {canSign && signingMode && (
            <div className={`${mobileToolsOpen ? "block" : "hidden"} lg:block lg:w-80 xl:w-88 border-b lg:border-b-0 lg:border-r border-slate-200 bg-white overflow-y-auto shrink-0 p-4 space-y-4 text-xs`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-brand-blue font-bold">
                  <ShieldCheck className="w-4 h-4 text-brand-gold" />
                  <span>Super Admin Signing Studio</span>
                </div>
                <span className="text-[10px] font-mono text-slate-400">Page {activePage}/{totalPages}</span>
              </div>

              <p className="text-[11px] text-slate-500 leading-relaxed">
                Upload your signature and the relevant stamp (PNG format only) for this document, insert them onto the page, then drag and resize each item to fit the exact field.
              </p>

              {/* Step 1: Signature creation / upload */}
              <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-brand-blue flex items-center gap-1.5">
                    <FileSignature className="w-3.5 h-3.5 text-brand-gold" />
                    1. {isInvitedSigner ? "Your Electronic Signature" : "Advocate Signature"}
                  </span>
                  <label className="text-[11px] font-semibold text-brand-blue underline cursor-pointer">
                    {sessionSignatureUrl ? "Change PNG" : "Upload PNG"}
                    <input
                      type="file"
                      accept=".png,image/png"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleUploadSignatureFile(f);
                        e.target.value = "";
                      }}
                    />
                  </label>
                </div>

                {isInvitedSigner && (
                  <div className="space-y-1.5">
                    <label className="block text-[10px] uppercase font-mono text-slate-500">
                      Or type your full name
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={typedSignatureName}
                        onChange={(e) => setTypedSignatureName(e.target.value)}
                        placeholder={currentUser?.name || "Full name"}
                        className="flex-1 min-w-0 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs outline-none focus:ring-2 focus:ring-brand-gold"
                      />
                      <button
                        type="button"
                        onClick={handleTypedSignature}
                        className="px-2.5 py-1.5 bg-brand-blue text-brand-gold rounded-lg text-[11px] font-bold cursor-pointer"
                      >
                        Create
                      </button>
                    </div>
                  </div>
                )}

                {sessionSignatureUrl ? (
                  <div className="space-y-2">
                    <div className="bg-white border border-slate-200 rounded-lg p-2 flex items-center justify-center">
                      <img src={sessionSignatureUrl} alt="Signature Preview" className="h-12 object-contain" referrerPolicy="no-referrer" />
                    </div>
                    <button
                      type="button"
                      onClick={() => insertSignatureOnPage(sessionSignatureUrl)}
                      className="w-full py-2 bg-brand-blue hover:bg-brand-blue/90 text-brand-gold font-bold rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <FileSignature className="w-3.5 h-3.5" />
                      <span>Insert Signature onto Page {activePage}</span>
                    </button>
                  </div>
                ) : (
                  <label className="block border border-dashed border-slate-300 hover:border-brand-gold bg-white rounded-lg p-3 text-center cursor-pointer transition-colors">
                    <Upload className="w-4 h-4 text-brand-gold mx-auto mb-1" />
                    <span className="block font-semibold text-slate-700">Upload Your Signature (PNG Only)</span>
                    <span className="block text-[10px] text-slate-400">Only .png format is accepted</span>
                    <input
                      type="file"
                      accept=".png,image/png"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleUploadSignatureFile(f);
                        e.target.value = "";
                      }}
                    />
                  </label>
                )}
              </div>

              {/* Step 2: Relevant Stamp Selection & Upload (Super Admin only) */}
              {isSuperAdmin && (
              <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-brand-blue flex items-center gap-1.5">
                    <Stamp className="w-3.5 h-3.5 text-brand-gold" />
                    2. Relevant Document Stamp
                  </span>
                </div>

                <div>
                  <label className="block text-[10px] uppercase font-mono text-slate-500 mb-1">
                    Stamp Purpose / Designation
                  </label>
                  <select
                    value={selectedStampType}
                    onChange={(e) => setSelectedStampType(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-brand-blue outline-none focus:ring-2 focus:ring-brand-gold"
                  >
                    {STAMP_TYPE_OPTIONS.map(opt => (
                      <option key={opt} value={opt}>{opt}</option>
                    ))}
                  </select>
                </div>

                {selectedStampType === "CUSTOM" && (
                  <input
                    type="text"
                    value={customStampLabel}
                    onChange={(e) => setCustomStampLabel(e.target.value)}
                    placeholder="Enter stamp label (e.g. FILED & VERIFIED)"
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs outline-none focus:ring-2 focus:ring-brand-gold"
                  />
                )}

                <label className="block border border-dashed border-slate-300 hover:border-brand-gold bg-white rounded-lg p-3 text-center cursor-pointer transition-colors">
                  <Upload className="w-4 h-4 text-brand-gold mx-auto mb-1" />
                  <span className="block font-semibold text-slate-700">
                    Upload &ldquo;{resolvedStampLabel}&rdquo; Stamp (PNG Only)
                  </span>
                  <span className="block text-[10px] text-slate-400">Only .png stamp file accepted from laptop or phone</span>
                  <input
                    type="file"
                    accept=".png,image/png"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadStampFile(f);
                      e.target.value = "";
                    }}
                  />
                </label>

                {activeStampImageUrl && (
                  <div className="space-y-2 pt-1">
                    <div className="bg-white border border-slate-200 rounded-lg p-2 flex items-center justify-center">
                      <img src={activeStampImageUrl} alt={resolvedStampLabel} className="h-14 object-contain" referrerPolicy="no-referrer" />
                    </div>
                    <button
                      type="button"
                      onClick={() => insertStampOnPage(activeStampImageUrl, resolvedStampLabel)}
                      className="w-full py-2 bg-brand-gold hover:bg-brand-gold-light text-brand-blue font-bold rounded-lg flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                    >
                      <Stamp className="w-3.5 h-3.5" />
                      <span>Insert &ldquo;{resolvedStampLabel}&rdquo; Stamp onto Page {activePage}</span>
                    </button>
                  </div>
                )}

                {/* Saved Uploaded Stamps Library */}
                {savedStamps.length > 0 && (
                  <div className="pt-2 border-t border-slate-200 space-y-1.5">
                    <span className="text-[10px] uppercase font-mono text-slate-500 block">Your Uploaded Stamps</span>
                    <div className="grid grid-cols-2 gap-2">
                      {savedStamps.map(stp => (
                        <div key={stp.id} className="bg-white border border-slate-200 rounded-lg p-2 flex flex-col items-center gap-1.5 relative group">
                          <button
                            type="button"
                            onClick={() => handleDeleteSavedStamp(stp.id)}
                            title="Delete saved stamp"
                            className="absolute top-1 right-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                          <img src={stp.imageUrl} alt={stp.label} className="h-10 w-10 object-contain" referrerPolicy="no-referrer" />
                          <span className="text-[10px] font-bold text-brand-blue truncate max-w-full">{stp.label}</span>
                          <button
                            type="button"
                            onClick={() => insertStampOnPage(stp.imageUrl, stp.label)}
                            className="w-full py-1 bg-slate-100 hover:bg-brand-blue hover:text-brand-gold text-slate-700 rounded text-[10px] font-bold cursor-pointer transition-colors"
                          >
                            Insert
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              )}

              {/* Placed Summary */}
              <div className="p-3 rounded-xl border border-slate-200 bg-white space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-brand-blue">
                    Placed on Document ({isInvitedSigner ? placements.filter(p => canEditPlacement(p)).length : placements.length})
                  </span>
                  {placements.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setPlacements(prev => prev.filter(p => !canEditPlacement(p)));
                        setSelectedPlacementId(null);
                      }}
                      className="text-[10px] text-rose-600 hover:underline font-semibold cursor-pointer"
                    >
                      Clear All
                    </button>
                  )}
                </div>
                {placements.length === 0 ? (
                  <p className="text-[11px] text-slate-400">No signature or stamp placed yet.</p>
                ) : (
                  <div className="space-y-1 max-h-32 overflow-y-auto">
                    {placements.filter(p => canEditPlacement(p)).map(p => (
                      <div
                        key={p.id}
                        onClick={() => {
                          setSelectedPlacementId(p.id);
                          setActivePage(p.page || 1);
                        }}
                        className={`px-2 py-1.5 rounded border text-[11px] flex items-center justify-between cursor-pointer ${
                          selectedPlacementId === p.id
                            ? "border-brand-gold bg-amber-50 font-semibold text-brand-blue"
                            : "border-slate-100 bg-slate-50 text-slate-600"
                        }`}
                      >
                        <span className="truncate">
                          {p.kind === "STAMP" ? `Stamp: ${p.label || "STAMP"}` : "Signature"} • P.{p.page || 1}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            removePlacement(p.id);
                          }}
                          className="text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Document Canvas Area */}
          <div
            onClick={() => setSelectedPlacementId(null)}
            className="flex-1 overflow-y-auto bg-slate-200/70 p-3 sm:p-6 space-y-5"
          >
            {doc.contentUrl && previewMode === "FILE" ? (
              doc.contentUrl.startsWith("data:image") ? (
                <div className="max-w-3xl mx-auto">
                  <div
                    ref={(el) => { pageContainerRefs.current[1] = el; }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setActivePage(1);
                      setSelectedPlacementId(null);
                    }}
                    className="relative bg-white shadow-lg rounded-md overflow-hidden select-none"
                  >
                    <img
                      src={doc.contentUrl}
                      alt={doc.name}
                      className="w-full h-auto block pointer-events-none select-none"
                      referrerPolicy="no-referrer"
                    />
                    {renderOverlaysForPage(1)}
                  </div>
                </div>
              ) : doc.contentUrl.startsWith("data:application/pdf") ? (
                <div className="max-w-3xl mx-auto space-y-5">
                  {pdfLoading && (
                    <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-xs text-slate-500">
                      Rendering PDF pages for viewing &amp; signing...
                    </div>
                  )}
                  {pdfError && (
                    <div className="bg-white border border-rose-200 rounded-xl p-6 text-center space-y-3">
                      <p className="text-xs text-rose-700 font-medium">{pdfError}</p>
                      <iframe src={doc.contentUrl} className="w-full h-[460px] border-0 rounded" title={doc.name} />
                    </div>
                  )}
                  {!pdfLoading && !pdfError && pdfPages.map(page => (
                    <div key={page.pageNumber} className="space-y-1.5">
                      <div className="flex items-center justify-between px-1 text-[11px] font-mono text-slate-600">
                        <span>Page {page.pageNumber} of {pdfPages.length}</span>
                        {canSign && signingMode && activePage === page.pageNumber && (
                          <span className="text-brand-blue font-bold bg-brand-gold/30 px-2 py-0.5 rounded">
                            Active Placement Page
                          </span>
                        )}
                      </div>
                      <div
                        ref={(el) => { pageContainerRefs.current[page.pageNumber] = el; }}
                        onClick={(e) => {
                          e.stopPropagation();
                          setActivePage(page.pageNumber);
                          setSelectedPlacementId(null);
                        }}
                        className={`relative bg-white shadow-lg rounded-md overflow-hidden select-none border-2 ${
                          canSign && signingMode && activePage === page.pageNumber
                            ? "border-brand-gold"
                            : "border-transparent"
                        }`}
                      >
                        <img
                          src={page.dataUrl}
                          alt={`${doc.name} Page ${page.pageNumber}`}
                          className="w-full h-auto block pointer-events-none select-none"
                        />
                        {renderOverlaysForPage(page.pageNumber)}
                      </div>
                    </div>
                  ))}
                </div>
              ) : doc.contentUrl.startsWith("data:text/") ? (
                <div className="max-w-3xl mx-auto">
                  <div
                    ref={(el) => { pageContainerRefs.current[1] = el; }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setActivePage(1);
                      setSelectedPlacementId(null);
                    }}
                    className="relative bg-white border border-slate-200 rounded-md p-6 sm:p-10 shadow-lg min-h-[600px]"
                  >
                    <pre className="font-mono text-[11px] text-slate-700 whitespace-pre-wrap break-words pointer-events-none">
                      {decodeTextDataUrl(doc.contentUrl)}
                    </pre>
                    {renderOverlaysForPage(1)}
                  </div>
                </div>
              ) : (
                <div className="max-w-xl mx-auto bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3 shadow-sm">
                  <FileText className="w-10 h-10 text-brand-gold mx-auto" />
                  <div>
                    <h4 className="font-display font-bold text-sm text-brand-blue">{doc.name}</h4>
                    <p className="text-xs text-slate-500 mt-1">
                      Inline browser preview is unavailable for this file format ({doc.fileType || "Binary document"}). Download the file or switch to the Vault Record Sheet.
                    </p>
                  </div>
                </div>
              )
            ) : (
              /* Official Vault Record Sheet (No system-generated stamp/signature; only Super Admin's placed overlays) */
              <div className="max-w-2xl mx-auto space-y-3">
                {!doc.contentUrl && (
                  <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-[11px] text-blue-800 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                    <span>
                      Showing the Vault Record Sheet. {isInvitedSigner ? "Create your electronic signature and place it on this sheet." : isSuperAdmin ? "Open Sign & Stamp to upload and place your signature and relevant stamp onto this sheet." : ""}
                    </span>
                  </div>
                )}

                <div
                  ref={(el) => { pageContainerRefs.current[1] = el; }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setActivePage(1);
                    setSelectedPlacementId(null);
                  }}
                  className="bg-white border border-slate-200 shadow-lg p-6 sm:p-10 rounded-md min-h-[620px] flex flex-col justify-between font-serif relative overflow-hidden"
                >
                  <div className="absolute inset-0 flex items-center justify-center opacity-[0.03] pointer-events-none select-none">
                    <Scale className="w-80 h-80 text-brand-blue" />
                  </div>

                  <div className="space-y-4 relative z-10 pointer-events-none">
                    <div className="text-center border-b pb-4 border-slate-200 font-sans">
                      <h2 className="font-display font-black text-brand-blue text-base tracking-wide">Kurumi Esendi Advocates</h2>
                      <p className="text-[10px] text-slate-500 uppercase tracking-wider">Supreme Constitutional Counsel, Tax Litigations &amp; Energy Conveyancing</p>
                      <p className="text-[9px] text-slate-400 mt-1 font-mono">Nairobi Registry • LSK Bar No: LSK/2012/10492 • Official Vault Record</p>
                    </div>

                    <div className="flex justify-between items-start text-[10px] font-sans pb-3 border-b border-dashed border-slate-100 gap-4">
                      <div className="text-slate-500">
                        <p>CATEGORY: <strong className="text-slate-800 font-semibold">{getDocCategoryLabel(doc.category)}</strong></p>
                        <p>MATTER: <strong className="text-slate-800 font-semibold">{doc.caseTitle || "General Firm Record"}</strong></p>
                        <p>UPLOADED BY: <strong className="text-slate-800 font-semibold">{doc.uploadedByName}</strong></p>
                      </div>
                      <div className="text-right text-slate-500 shrink-0">
                        <p>VERSION: <strong className="text-slate-800 font-semibold">v{doc.version}</strong></p>
                        <p>DATED: <strong className="text-slate-800 font-semibold">{doc.uploadedAt ? new Date(doc.uploadedAt).toLocaleDateString() : "N/A"}</strong></p>
                        <p>SIZE: <strong className="text-slate-800 font-semibold">{formatDocSize(doc.size)}</strong></p>
                      </div>
                    </div>

                    <div className="pt-2 text-center">
                      <h3 className="font-sans font-bold text-xs uppercase text-brand-blue underline decoration-brand-gold tracking-wide">
                        {doc.name.replace(/\.[^/.]+$/, "")}
                      </h3>
                    </div>

                    <div className="text-xs leading-relaxed text-slate-700 whitespace-pre-wrap font-serif pt-2 min-h-[140px]">
                      <p className="indent-8 max-w-prose">
                        This official record represents <strong>{doc.name}</strong>, filed in the Kurumi Esendi Advocates Document Vault as part of Kenyan litigation, conveyancing, employment, succession, or transactional proceedings.
                        Pursuant to Section 134 of the Evidence Act (Cap 80, Laws of Kenya) and the Advocates Act (Cap 16), this entry is preserved in indexed vault storage under Advocate-Client privilege.
                      </p>
                    </div>
                  </div>

                  {/* Designated Signature & Stamp Fields (Empty until Super Admin places her uploaded stamps) */}
                  <div className="pt-6 border-t border-slate-200 flex justify-between items-end relative z-10 mt-6 min-h-[110px] font-sans pointer-events-none">
                    <div className="space-y-1 text-left">
                      <span className="text-[9px] text-slate-400 uppercase font-mono block">Advocate Signature Field</span>
                      <div className="h-14 w-36 border border-dashed border-slate-200 rounded bg-slate-50/40 flex items-center justify-center text-[9px] text-slate-300">
                        Signature Area
                      </div>
                      <span className="text-[10px] font-bold text-brand-blue block leading-none">{firmSettings.advocateName || "Kurumi Esendi, Senior Counsel"}</span>
                      <span className="text-[9px] text-slate-400 block leading-none">Commissioner for Oaths &amp; Notary Public</span>
                    </div>

                    <div className="space-y-1 text-right">
                      <span className="text-[9px] text-slate-400 uppercase font-mono block">Official Stamp Field</span>
                      <div className="h-16 w-28 border border-dashed border-slate-200 rounded bg-slate-50/40 ml-auto flex items-center justify-center text-[9px] text-slate-300">
                        Stamp Area
                      </div>
                      <span className="text-[9px] text-slate-400 block leading-none">
                        {doc.digitalSignedBy
                          ? `Signed by ${doc.digitalSignedBy}${doc.stampLabel ? ` (${doc.stampLabel})` : ""}`
                          : signatureRequest
                            ? `Awaiting ${signatureRequest.signeeName}'s Signature`
                            : "Awaiting Super Admin Stamp"}
                      </span>
                    </div>
                  </div>

                  {renderOverlaysForPage(1)}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-4 py-3 border-t border-slate-200 bg-slate-100 flex flex-wrap justify-between items-center gap-3 shrink-0 font-sans text-xs">
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg font-semibold text-slate-700 flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print</span>
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            {canSign && signingMode && (
              <button
                type="button"
                disabled={saving || placements.length === 0}
                onClick={handleSaveSignedDocument}
                className="px-4 py-2 bg-brand-blue hover:bg-brand-blue/90 text-brand-gold font-bold rounded-lg flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {saving
                    ? "Saving Signed Copy..."
                    : isInvitedSigner
                      ? "Submit My Signature"
                      : "Save Signed & Stamped Document"}
                </span>
              </button>
            )}

            <a
              href={downloadHref}
              download={downloadFilename}
              onClick={() => onLogDownload(doc)}
              className="px-4 py-2 bg-brand-gold hover:bg-brand-gold-light text-brand-blue font-bold rounded-lg flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{doc.signedContentUrl ? "Download Signed Copy" : "Download File"}</span>
            </a>

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-200 hover:bg-slate-300 rounded-lg font-semibold text-slate-700 cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
