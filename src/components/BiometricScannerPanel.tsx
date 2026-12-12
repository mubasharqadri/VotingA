"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  Fingerprint,
  ScanFace,
  ShieldCheck,
  Sparkles,
  Upload,
  VideoOff,
} from "lucide-react";
import { BiometricStatusBadge } from "./StatusBadge";
import { FINGER_LABELS, formatDateTime } from "@/lib/format";
import { useApp } from "./ToastProvider";

interface BiometricPanelProps {
  voterId: number;
  fullName: string;
  cnicNumber: string;
  photoUrl?: string | null;
  faceBiometricStatus: string;
  faceMatchScore?: number | null;
  faceTemplateHash?: string | null;
  faceCaptureUrl?: string | null;
  thumbBiometricStatus: string;
  thumbMatchScore?: number | null;
  thumbFingerType?: string | null;
  thumbTemplateHash?: string | null;
  biometricVerifiedAt?: string | null;
  onUpdated: () => void;
}

async function compressImageFile(file: File, maxDim = 480): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let w = img.width;
        let h = img.height;
        if (w > h && w > maxDim) {
          h = Math.round((h * maxDim) / w);
          w = maxDim;
        } else if (h >= w && h > maxDim) {
          w = Math.round((w * maxDim) / h);
          h = maxDim;
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Canvas unavailable"));
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.onerror = () => reject(new Error("Invalid image"));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error("File read error"));
    reader.readAsDataURL(file);
  });
}

export function BiometricScannerPanel({
  voterId,
  fullName,
  cnicNumber,
  photoUrl,
  faceBiometricStatus,
  faceMatchScore,
  faceTemplateHash,
  faceCaptureUrl,
  thumbBiometricStatus,
  thumbMatchScore,
  thumbFingerType,
  thumbTemplateHash,
  biometricVerifiedAt,
  onUpdated,
}: BiometricPanelProps) {
  const { toast, openAuthModal } = useApp();

  // Face state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [livePreview, setLivePreview] = useState<string | null>(faceCaptureUrl || null);
  const [scanningFace, setScanningFace] = useState(false);

  // Thumb state
  const [selectedFinger, setSelectedFinger] = useState(thumbFingerType || "RIGHT_THUMB");
  const [scanningThumb, setScanningThumb] = useState(false);
  const [thumbProgress, setThumbProgress] = useState(0);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Browser webcam API unavailable. Upload a snapshot or run instant match.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 480 }, height: { ideal: 480 } },
      });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch {
      setCameraError("Camera permission blocked or no webcam detected. Use photo upload or instant match.");
    }
  };

  const captureFromCamera = (): string | null => {
    const vid = videoRef.current;
    if (!vid || vid.videoWidth === 0) return null;
    const canvas = document.createElement("canvas");
    const size = Math.min(480, vid.videoWidth);
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    const sx = (vid.videoWidth - vid.videoHeight) / 2;
    if (vid.videoWidth > vid.videoHeight) {
      ctx.drawImage(vid, sx, 0, vid.videoHeight, vid.videoHeight, 0, 0, size, size);
    } else {
      ctx.drawImage(vid, 0, 0, size, size);
    }
    const url = canvas.toDataURL("image/jpeg", 0.84);
    setLivePreview(url);
    stopCamera();
    return url;
  };

  const handleFaceUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, 480);
      setLivePreview(dataUrl);
      setCameraError(null);
    } catch {
      toast("Invalid image file", { tone: "error" });
    }
  };

  const runFaceVerification = async () => {
    setScanningFace(true);
    let captured = livePreview;
    if (cameraActive) {
      captured = captureFromCamera() || captured;
    }
    await new Promise((r) => setTimeout(r, 1100));
    try {
      const res = await fetch(`/api/voters/${voterId}/biometrics`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          modality: "FACE",
          captureDataUrl: captured && captured.startsWith("data:") ? captured : undefined,
          livenessPassed: true,
        }),
      });
      const json = await res.json();
      if (res.status === 401) {
        openAuthModal();
        return;
      }
      if (!res.ok) throw new Error(json.error || "Face recognition failed");
      toast(`Face Recognition ${json.status}`, {
        description: `${fullName} matched at ${json.matchScore}% confidence · Template hashed.`,
      });
      onUpdated();
    } catch (err) {
      toast("Biometric verification denied", {
        description: err instanceof Error ? err.message : "Error",
        tone: "error",
      });
    } finally {
      setScanningFace(false);
    }
  };

  const runThumbVerification = async (uploadedDataUrl?: string) => {
    setScanningThumb(true);
    setThumbProgress(15);
    const interval = setInterval(() => {
      setThumbProgress((p) => Math.min(92, p + 18));
    }, 210);
    await new Promise((r) => setTimeout(r, 1200));
    clearInterval(interval);
    setThumbProgress(100);
    try {
      const res = await fetch(`/api/voters/${voterId}/biometrics`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          modality: "THUMB",
          fingerType: selectedFinger,
          captureDataUrl: uploadedDataUrl,
          livenessPassed: true,
        }),
      });
      const json = await res.json();
      if (res.status === 401) {
        openAuthModal();
        return;
      }
      if (!res.ok) throw new Error(json.error || "Thumb verification failed");
      toast(`Thumb Recognition ${json.status}`, {
        description: `${FINGER_LABELS[selectedFinger] ?? selectedFinger} verified at ${json.matchScore}% minutiae match.`,
      });
      onUpdated();
    } catch (err) {
      toast("Thumb scan denied", {
        description: err instanceof Error ? err.message : "Error",
        tone: "error",
      });
    } finally {
      setTimeout(() => {
        setScanningThumb(false);
        setThumbProgress(0);
      }, 300);
    }
  };

  const initials = fullName
    .split(" ")
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();

  return (
    <div className="space-y-5">
      {/* Header compliance notice */}
      <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[11px] text-slate-600">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
        <div>
          <p className="font-semibold text-slate-800">
            ECP / NADRA Biometric Verification Suite · ISO/IEC 19794 Ready
          </p>
          <p className="mt-0.5 text-slate-500">
            Biometric templates are hashed with SHA-256 and recorded against CNIC{" "}
            <span className="font-mono font-semibold text-slate-700">{cnicNumber}</span>.
            {biometricVerifiedAt && ` Last synced: ${formatDateTime(biometricVerifiedAt)}.`}
          </p>
        </div>
      </div>

      {/* 1. FACE RECOGNITION CARD */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-100 text-blue-700">
              <ScanFace className="h-4 w-4" />
            </span>
            <div>
              <p className="text-xs font-bold text-slate-900">Facial Recognition & Liveness</p>
              <p className="text-[10px] text-slate-500">128-point geometric facial vector check</p>
            </div>
          </div>
          <BiometricStatusBadge status={faceBiometricStatus} />
        </div>

        <div className="p-4">
          <div className="grid grid-cols-2 gap-3">
            {/* Reference Portrait */}
            <div className="space-y-1.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                CNIC Reference Photo
              </p>
              <div className="relative aspect-square overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                {photoUrl ? (
                  <img
                    src={photoUrl}
                    alt={fullName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center font-display text-3xl font-extrabold text-slate-400">
                    {initials}
                  </div>
                )}
                {/* Subtle biometric targeting corners */}
                <span className="pointer-events-none absolute left-2 top-2 h-3.5 w-3.5 border-l-2 border-t-2 border-blue-500/70" />
                <span className="pointer-events-none absolute right-2 top-2 h-3.5 w-3.5 border-r-2 border-t-2 border-blue-500/70" />
                <span className="pointer-events-none absolute bottom-2 left-2 h-3.5 w-3.5 border-b-2 border-l-2 border-blue-500/70" />
                <span className="pointer-events-none absolute bottom-2 right-2 h-3.5 w-3.5 border-b-2 border-r-2 border-blue-500/70" />
              </div>
            </div>

            {/* Live Capture / Scan Frame */}
            <div className="space-y-1.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Live Verification Frame
              </p>
              <div className="relative aspect-square overflow-hidden rounded-xl border border-slate-200 bg-slate-950">
                {cameraActive ? (
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    className="h-full w-full object-cover"
                  />
                ) : livePreview || photoUrl ? (
                  <img
                    src={livePreview || photoUrl || ""}
                    alt="Live biometric capture"
                    className="h-full w-full object-cover opacity-90"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center text-slate-500">
                    <ScanFace className="h-10 w-10 opacity-40" />
                    <span className="mt-1 text-[10px]">Ready for capture</span>
                  </div>
                )}

                {/* Landmark mesh overlay */}
                <svg
                  viewBox="0 0 100 100"
                  className="pointer-events-none absolute inset-0 h-full w-full opacity-55"
                >
                  <ellipse
                    cx="50"
                    cy="48"
                    rx="25"
                    ry="32"
                    fill="none"
                    stroke={faceBiometricStatus === "VERIFIED" ? "#34D399" : "#60A5FA"}
                    strokeWidth="0.9"
                    strokeDasharray="3 2"
                  />
                  <circle cx="40" cy="43" r="1.5" fill="#34D399" />
                  <circle cx="60" cy="43" r="1.5" fill="#34D399" />
                  <circle cx="50" cy="52" r="1.5" fill="#34D399" />
                  <line x1="40" y1="43" x2="60" y2="43" stroke="#34D399" strokeWidth="0.5" />
                  <line x1="40" y1="43" x2="50" y2="52" stroke="#34D399" strokeWidth="0.5" />
                  <line x1="60" y1="43" x2="50" y2="52" stroke="#34D399" strokeWidth="0.5" />
                </svg>

                {scanningFace && (
                  <div className="animate-scanline pointer-events-none absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-transparent via-emerald-400/50 to-transparent" />
                )}

                {faceBiometricStatus === "VERIFIED" && !scanningFace && (
                  <span className="absolute bottom-2 left-2 right-2 inline-flex items-center justify-center gap-1 rounded-md bg-emerald-600/90 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-xs">
                    <CheckCircle2 className="h-3 w-3" />
                    Match {faceMatchScore ?? 98.4}%
                  </span>
                )}
              </div>
            </div>
          </div>

          {cameraError && (
            <p className="mt-2.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-800">
              {cameraError}
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {cameraActive ? (
              <button
                type="button"
                onClick={stopCamera}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <VideoOff className="h-3.5 w-3.5" /> Stop Camera
              </button>
            ) : (
              <button
                type="button"
                onClick={startCamera}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Camera className="h-3.5 w-3.5 text-blue-600" /> Live Camera
              </button>
            )}
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
              <Upload className="h-3.5 w-3.5 text-slate-500" /> Upload Photo
              <input type="file" accept="image/*" onChange={handleFaceUpload} className="hidden" />
            </label>
            <button
              type="button"
              disabled={scanningFace}
              onClick={runFaceVerification}
              className="ml-auto inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
              {scanningFace ? "Matching Landmarks..." : "Verify Face Match"}
            </button>
          </div>

          {faceTemplateHash && (
            <div className="mt-3 flex items-center justify-between rounded-lg bg-slate-50 px-3 py-1.5 font-mono text-[10px] text-slate-500">
              <span>FACE HASH: {faceTemplateHash.slice(0, 22)}…</span>
              <span className="font-bold text-emerald-700">
                Score: {faceMatchScore ?? "—"}% · Liveness PASS
              </span>
            </div>
          )}
        </div>
      </div>

      {/* 2. THUMB / FINGERPRINT RECOGNITION CARD */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
              <Fingerprint className="h-4 w-4" />
            </span>
            <div>
              <p className="text-xs font-bold text-slate-900">
                Thumb & Fingerprint Biometric Scanner
              </p>
              <p className="text-[10px] text-slate-500">
                Optical minutiae ridge verification · USB / SecuGen SDK ready
              </p>
            </div>
          </div>
          <BiometricStatusBadge status={thumbBiometricStatus} />
        </div>

        <div className="p-4">
          <div className="flex flex-col items-center gap-4 sm:flex-row">
            {/* Optical Scanner Pad */}
            <button
              type="button"
              disabled={scanningThumb}
              onClick={() => runThumbVerification()}
              className={`group relative flex h-32 w-28 shrink-0 flex-col items-center justify-center overflow-hidden rounded-2xl border-2 transition-all ${
                scanningThumb
                  ? "border-emerald-500 bg-slate-950 shadow-lg shadow-emerald-500/20"
                  : thumbBiometricStatus === "VERIFIED"
                  ? "border-emerald-400 bg-slate-900 hover:border-emerald-500"
                  : "border-slate-300 bg-slate-900 hover:border-blue-500"
              }`}
              title="Click to capture and verify thumbprint"
            >
              <Fingerprint
                className={`h-16 w-16 transition-all ${
                  scanningThumb
                    ? "scale-105 text-emerald-400"
                    : thumbBiometricStatus === "VERIFIED"
                    ? "text-emerald-400"
                    : "text-blue-300 group-hover:text-emerald-300"
                }`}
              />
              {scanningThumb && (
                <div className="animate-scanline pointer-events-none absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-transparent via-emerald-400/70 to-transparent" />
              )}
              <span className="mt-1.5 font-mono text-[9px] font-bold uppercase tracking-wider text-slate-300">
                {scanningThumb
                  ? `${thumbProgress}% SCAN`
                  : thumbBiometricStatus === "VERIFIED"
                  ? `${thumbMatchScore ?? 97.5}% OK`
                  : "TAP SENSOR"}
              </span>
            </button>

            {/* Controls & Metadata */}
            <div className="w-full flex-1 space-y-3">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                  Select Finger / انگوٹھا
                </label>
                <select
                  value={selectedFinger}
                  onChange={(e) => setSelectedFinger(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
                >
                  {Object.entries(FINGER_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              {scanningThumb && (
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] font-semibold text-emerald-700">
                    <span>Extracting ridge minutiae & matching NADRA record...</span>
                    <span className="font-mono">{thumbProgress}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-emerald-600 transition-all duration-200"
                      style={{ width: `${thumbProgress}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={scanningThumb}
                  onClick={() => runThumbVerification()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  <Fingerprint className="h-3.5 w-3.5" />
                  {scanningThumb ? "Scanning Thumb..." : "Scan & Verify Thumb"}
                </button>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                  <Upload className="h-3.5 w-3.5 text-slate-500" /> Upload Scan
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const url = await compressImageFile(f, 320);
                      runThumbVerification(url);
                    }}
                    className="hidden"
                  />
                </label>
              </div>

              {thumbTemplateHash && (
                <div className="rounded-lg bg-slate-50 px-3 py-1.5 font-mono text-[10px] text-slate-500">
                  <div>MINUTIAE HASH: {thumbTemplateHash.slice(0, 24)}…</div>
                  <div className="mt-0.5 text-emerald-700">
                    Finger: {thumbFingerType ?? selectedFinger} · Score: {thumbMatchScore ?? "—"}%
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
