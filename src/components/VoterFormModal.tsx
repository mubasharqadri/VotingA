"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Accessibility,
  AlertCircle,
  Briefcase,
  Camera,
  CheckCircle2,
  Globe2,
  HeartPulse,
  Home,
  IdCard,
  RefreshCw,
  Save,
  ShieldCheck,
  Upload,
  UserPlus,
  Users,
  VideoOff,
  X,
} from "lucide-react";
import {
  ABROAD_COUNTRIES,
  DISABILITY_LABELS,
  EDUCATION_LABELS,
  computeAgeFromDob,
  formatCnicInput,
  generateCnicSuggestion,
  generateEpicSuggestion,
} from "@/lib/format";
import { useApp } from "./ToastProvider";

export interface ConstituencyOption {
  id: number;
  code: string;
  name: string;
  stateOrRegion?: string;
}

export interface StationOption {
  id: number;
  constituencyId: number;
  stationCode: string;
  name: string;
  wardNumber: string;
}

export interface EditableVoter {
  id?: number;
  epicNumber: string;
  cnicNumber: string;
  cnicIssueDate: string;
  cnicExpiryDate: string;
  cnicIsLifetime?: boolean;
  cnicFamilyNumber?: string;
  nadraVerified?: boolean;
  nadraStatus?: string;
  nadraTrackingId?: string | null;
  nadraRemarks?: string | null;
  photoUrl?: string | null;
  faceBiometricStatus?: string;
  faceMatchScore?: number | null;
  faceTemplateHash?: string | null;
  faceCaptureUrl?: string | null;
  thumbBiometricStatus?: string;
  thumbMatchScore?: number | null;
  thumbFingerType?: string | null;
  thumbTemplateHash?: string | null;
  biometricVerifiedAt?: string | null;
  fullName: string;
  guardianName: string;
  dateOfBirth: string;
  gender: string;
  phone: string;
  email?: string | null;
  houseNumber?: string;
  streetNumber?: string;
  sectorOrBlock?: string | null;
  permanentAddress?: string;
  currentHouseNumber?: string | null;
  currentStreetNumber?: string | null;
  currentAddress?: string;
  address: string;
  postalCode: string;
  householdCode: string;
  nationalIdLast4: string;
  ntnNumber?: string | null;
  isTaxFiler?: boolean;
  educationLevel?: string;
  educationDetail?: string | null;
  occupation?: string | null;
  businessName?: string | null;
  memberFromDate?: string;
  familyMembersCount?: number;
  voterMembersCount?: number;
  hasDisability?: boolean;
  disabilityType?: string | null;
  disabilityCertificateNo?: string | null;
  disabilityNotes?: string | null;
  residencyStatus?: string;
  abroadCountry?: string | null;
  abroadCity?: string | null;
  isDeceased?: boolean;
  dateOfDeath?: string | null;
  deathCertificateNo?: string | null;
  previousConstituencyCode?: string | null;
  previousConstituencyName?: string | null;
  transferredAt?: string | null;
  constituencyId: number;
  pollingStationId?: number | null;
  status: string;
  voterCategory: string;
  partNumber: string;
  verificationNotes?: string | null;
  votedLastCycle: boolean;
}

interface NadraCheckResponse {
  verified: boolean;
  status: string;
  trackingId: string;
  provinceName: string;
  gatewayMode: string;
  remarks: string;
  checks: Array<{ key: string; label: string; passed: boolean; detail: string }>;
}

type FormStep = "identity" | "personal" | "address" | "family" | "vital";

const SAMPLE_PORTRAITS = [
  { label: "Male Portrait", url: "/images/voter-male-1.png" },
  { label: "Female Portrait", url: "/images/voter-female-1.png" },
  { label: "Senior Male", url: "/images/voter-male-2.png" },
  { label: "Senior Female", url: "/images/voter-female-2.png" },
];

async function resizePhotoFile(file: File, maxDim = 420): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const size = Math.min(maxDim, Math.max(img.width, img.height));
        const ratio = Math.min(size / img.width, size / img.height);
        canvas.width = Math.round(img.width * ratio);
        canvas.height = Math.round(img.height * ratio);
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Canvas unavailable"));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.84));
      };
      img.onerror = () => reject(new Error("Invalid image"));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error("Unable to read image"));
    reader.readAsDataURL(file);
  });
}

export function VoterFormModal({
  open,
  onClose,
  onSaved,
  constituencies,
  stations,
  defaultConstituencyId,
  voter,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  constituencies: ConstituencyOption[];
  stations: StationOption[];
  defaultConstituencyId?: number;
  voter?: EditableVoter | null;
}) {
  const { toast, openAuthModal } = useApp();
  const isEdit = Boolean(voter?.id);
  const [step, setStep] = useState<FormStep>("identity");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Camera snapshot state for portrait picture
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [camOpen, setCamOpen] = useState(false);

  // NADRA inline check state
  const [checkingNadra, setCheckingNadra] = useState(false);
  const [nadraReceipt, setNadraReceipt] = useState<NadraCheckResponse | null>(null);

  // Fields
  const initialConstId =
    voter?.constituencyId ?? defaultConstituencyId ?? constituencies[0]?.id ?? 1;
  const [photoUrl, setPhotoUrl] = useState<string>("");
  const [constituencyId, setConstituencyId] = useState<number>(initialConstId);
  const [pollingStationId, setPollingStationId] = useState<string>("");
  const [epicNumber, setEpicNumber] = useState("");
  const [cnicNumber, setCnicNumber] = useState("");
  const [cnicIssueDate, setCnicIssueDate] = useState("2020-05-14");
  const [cnicExpiryDate, setCnicExpiryDate] = useState("2030-05-14");
  const [cnicIsLifetime, setCnicIsLifetime] = useState(false);
  const [nadraVerified, setNadraVerified] = useState(false);
  const [nadraStatus, setNadraStatus] = useState("UNVERIFIED");
  const [nadraTrackingId, setNadraTrackingId] = useState("");
  const [nadraRemarks, setNadraRemarks] = useState("");
  const [memberFromDate, setMemberFromDate] = useState("2022-01-15");
  const [status, setStatus] = useState("PENDING");
  const [partNumber, setPartNumber] = useState("Block-01");

  const [fullName, setFullName] = useState("");
  const [guardianName, setGuardianName] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("1992-05-14");
  const [gender, setGender] = useState("MALE");
  const [phone, setPhone] = useState("+92-300-");
  const [email, setEmail] = useState("");
  const [ntnNumber, setNtnNumber] = useState("");
  const [isTaxFiler, setIsTaxFiler] = useState(false);
  const [educationLevel, setEducationLevel] = useState("BACHELORS");
  const [educationDetail, setEducationDetail] = useState("");
  const [occupation, setOccupation] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [voterCategory, setVoterCategory] = useState("GENERAL");

  const [houseNumber, setHouseNumber] = useState("");
  const [streetNumber, setStreetNumber] = useState("");
  const [sectorOrBlock, setSectorOrBlock] = useState("");
  const [permanentAddress, setPermanentAddress] = useState("");
  const [sameAsPermanent, setSameAsPermanent] = useState(true);
  const [currentHouseNumber, setCurrentHouseNumber] = useState("");
  const [currentStreetNumber, setCurrentStreetNumber] = useState("");
  const [currentAddress, setCurrentAddress] = useState("");
  const [postalCode, setPostalCode] = useState("44000");

  const [cnicFamilyNumber, setCnicFamilyNumber] = useState("FRC-611-20410");
  const [householdCode, setHouseholdCode] = useState("HH-2041");
  const [familyMembersCount, setFamilyMembersCount] = useState(4);
  const [voterMembersCount, setVoterMembersCount] = useState(2);

  const [residencyStatus, setResidencyStatus] = useState<"IN_PAKISTAN" | "ABROAD">("IN_PAKISTAN");
  const [abroadCountry, setAbroadCountry] = useState("United Arab Emirates");
  const [abroadCity, setAbroadCity] = useState("Dubai");

  const [hasDisability, setHasDisability] = useState(false);
  const [disabilityType, setDisabilityType] = useState("PHYSICAL_MOBILITY");
  const [disabilityCertificateNo, setDisabilityCertificateNo] = useState("");
  const [disabilityNotes, setDisabilityNotes] = useState("");

  const [isDeceased, setIsDeceased] = useState(false);
  const [dateOfDeath, setDateOfDeath] = useState("");
  const [deathCertificateNo, setDeathCertificateNo] = useState("");
  const [votedLastCycle, setVotedLastCycle] = useState(false);
  const [verificationNotes, setVerificationNotes] = useState("");

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCamOpen(false);
  };

  useEffect(() => {
    if (!open) {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((tr) => tr.stop());
        streamRef.current = null;
      }
      const closeTimer = setTimeout(() => setCamOpen(false), 0);
      return () => clearTimeout(closeTimer);
    }
    const t = setTimeout(() => {
      setError(null);
      setStep("identity");
      setNadraReceipt(null);
    if (voter) {
      setPhotoUrl(voter.photoUrl ?? "");
      setConstituencyId(voter.constituencyId);
      setPollingStationId(voter.pollingStationId ? String(voter.pollingStationId) : "");
      setEpicNumber(voter.epicNumber);
      setCnicNumber(voter.cnicNumber);
      setCnicIssueDate(voter.cnicIssueDate || "2020-01-15");
      setCnicExpiryDate(voter.cnicExpiryDate || "2030-01-15");
      setCnicIsLifetime(Boolean(voter.cnicIsLifetime));
      setNadraVerified(Boolean(voter.nadraVerified));
      setNadraStatus(voter.nadraStatus ?? "UNVERIFIED");
      setNadraTrackingId(voter.nadraTrackingId ?? "");
      setNadraRemarks(voter.nadraRemarks ?? "");
      setMemberFromDate(voter.memberFromDate || "2020-01-15");
      setStatus(voter.status);
      setPartNumber(voter.partNumber || "Block-01");

      setFullName(voter.fullName);
      setGuardianName(voter.guardianName);
      setDateOfBirth(voter.dateOfBirth);
      setGender(voter.gender);
      setPhone(voter.phone);
      setEmail(voter.email ?? "");
      setNtnNumber(voter.ntnNumber ?? "");
      setIsTaxFiler(Boolean(voter.isTaxFiler));
      setEducationLevel(voter.educationLevel || "BACHELORS");
      setEducationDetail(voter.educationDetail ?? "");
      setOccupation(voter.occupation ?? "");
      setBusinessName(voter.businessName ?? "");
      setVoterCategory(voter.voterCategory || "GENERAL");

      setHouseNumber(voter.houseNumber || "12-A");
      setStreetNumber(voter.streetNumber || "St-4");
      setSectorOrBlock(voter.sectorOrBlock ?? "");
      const perm = voter.permanentAddress || voter.address || "";
      const curr = voter.currentAddress || voter.address || "";
      setPermanentAddress(perm);
      setCurrentHouseNumber(voter.currentHouseNumber || voter.houseNumber || "");
      setCurrentStreetNumber(voter.currentStreetNumber || voter.streetNumber || "");
      setCurrentAddress(curr);
      setSameAsPermanent(perm === curr);
      setPostalCode(voter.postalCode || "44000");

      setCnicFamilyNumber(voter.cnicFamilyNumber || "FRC-611-10400");
      setHouseholdCode(voter.householdCode || "HH-1001");
      setFamilyMembersCount(voter.familyMembersCount ?? 1);
      setVoterMembersCount(voter.voterMembersCount ?? 1);

      setResidencyStatus(voter.residencyStatus === "ABROAD" ? "ABROAD" : "IN_PAKISTAN");
      setAbroadCountry(voter.abroadCountry || "United Arab Emirates");
      setAbroadCity(voter.abroadCity || "Dubai");

      setHasDisability(Boolean(voter.hasDisability));
      setDisabilityType(
        voter.disabilityType && voter.disabilityType !== "NONE"
          ? voter.disabilityType
          : "PHYSICAL_MOBILITY"
      );
      setDisabilityCertificateNo(voter.disabilityCertificateNo ?? "");
      setDisabilityNotes(voter.disabilityNotes ?? "");

      setIsDeceased(Boolean(voter.isDeceased || voter.status === "DECEASED"));
      setDateOfDeath(voter.dateOfDeath ?? "");
      setDeathCertificateNo(voter.deathCertificateNo ?? "");
      setVotedLastCycle(Boolean(voter.votedLastCycle));
      setVerificationNotes(voter.verificationNotes ?? "");
    } else {
      const cid = defaultConstituencyId ?? constituencies[0]?.id ?? 1;
      const cObj = constituencies.find((c) => c.id === cid);
      const firstSt = stations.find((s) => s.constituencyId === cid);
      const prefix = cObj?.stateOrRegion?.includes("Sindh")
        ? "42301"
        : cObj?.stateOrRegion?.includes("Islamabad")
        ? "61101"
        : cObj?.stateOrRegion?.includes("Khyber")
        ? "17301"
        : cObj?.stateOrRegion?.includes("Balochistan")
        ? "54400"
        : "35202";
      setPhotoUrl("");
      setConstituencyId(cid);
      setPollingStationId(firstSt ? String(firstSt.id) : "");
      setEpicNumber(generateEpicSuggestion(cObj?.code ?? "NA-48"));
      setCnicNumber(generateCnicSuggestion(prefix, "MALE"));
      setCnicIssueDate("2021-06-15");
      setCnicExpiryDate("2031-06-15");
      setCnicIsLifetime(false);
      setNadraVerified(false);
      setNadraStatus("UNVERIFIED");
      setNadraTrackingId("");
      setNadraRemarks("");
      setMemberFromDate(new Date().toISOString().slice(0, 10));
      setStatus("PENDING");
      setPartNumber("Block-01");

      setFullName("");
      setGuardianName("");
      setDateOfBirth("1992-05-14");
      setGender("MALE");
      setPhone("+92-300-");
      setEmail("");
      setNtnNumber("");
      setIsTaxFiler(false);
      setEducationLevel("BACHELORS");
      setEducationDetail("");
      setOccupation("");
      setBusinessName("");
      setVoterCategory("GENERAL");

      setHouseNumber("");
      setStreetNumber("");
      setSectorOrBlock("");
      setPermanentAddress("");
      setSameAsPermanent(true);
      setCurrentHouseNumber("");
      setCurrentStreetNumber("");
      setCurrentAddress("");
      setPostalCode("44000");

      setCnicFamilyNumber(`FRC-${prefix.slice(0, 3)}-${Math.floor(20000 + Math.random() * 70000)}`);
      setHouseholdCode(`HH-${Math.floor(2000 + Math.random() * 7000)}`);
      setFamilyMembersCount(4);
      setVoterMembersCount(2);

      setResidencyStatus("IN_PAKISTAN");
      setAbroadCountry("United Arab Emirates");
      setAbroadCity("Dubai");

      setHasDisability(false);
      setDisabilityType("PHYSICAL_MOBILITY");
      setDisabilityCertificateNo("");
      setDisabilityNotes("");

      setIsDeceased(false);
      setDateOfDeath("");
      setDeathCertificateNo("");
      setVotedLastCycle(false);
      setVerificationNotes("");
    }
    }, 0);
    return () => clearTimeout(t);
  }, [open, voter, defaultConstituencyId, constituencies, stations]);

  const filteredStations = useMemo(
    () => stations.filter((s) => s.constituencyId === Number(constituencyId)),
    [stations, constituencyId]
  );

  const calculatedAge = useMemo(() => computeAgeFromDob(dateOfBirth), [dateOfBirth]);
  const countryCities = useMemo(
    () => ABROAD_COUNTRIES[abroadCountry] ?? [],
    [abroadCountry]
  );

  if (!open) return null;

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await resizePhotoFile(file, 420);
      setPhotoUrl(compressed);
    } catch {
      toast("Invalid photo file", { tone: "error" });
    }
  };

  const openWebcam = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      toast("Camera unavailable in this browser", {
        description: "Upload a JPEG/PNG image or choose a sample portrait instead.",
        tone: "warning",
      });
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } });
      streamRef.current = stream;
      setCamOpen(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch {
      toast("Unable to access webcam", { tone: "warning" });
    }
  };

  const snapWebcam = () => {
    const vid = videoRef.current;
    if (!vid || vid.videoWidth === 0) return;
    const canvas = document.createElement("canvas");
    const size = Math.min(400, vid.videoWidth, vid.videoHeight);
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(vid, 0, 0, size, size);
    setPhotoUrl(canvas.toDataURL("image/jpeg", 0.84));
    stopCamera();
  };

  const handleNadraPreCheck = async () => {
    setCheckingNadra(true);
    setError(null);
    try {
      const res = await fetch("/api/nadra/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cnicNumber,
          fullName: fullName.trim() || "Elector Applicant",
          dateOfBirth,
          gender,
          cnicIssueDate,
          cnicExpiryDate,
          cnicIsLifetime,
          isDeceased,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "NADRA check failed");
      const r: NadraCheckResponse = json.result;
      setNadraReceipt(r);
      setNadraVerified(r.verified);
      setNadraStatus(r.status);
      setNadraTrackingId(r.trackingId);
      setNadraRemarks(r.remarks);
      if (r.verified && status === "PENDING") setStatus("VERIFIED");
      toast(`NADRA Verisys: ${r.status}`, {
        description: r.remarks,
        tone: r.verified ? "success" : "warning",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "NADRA verification error");
    } finally {
      setCheckingNadra(false);
    }
  };

  const handleConstituencyChange = (newCid: number) => {
    setConstituencyId(newCid);
    const matching = stations.filter((s) => s.constituencyId === newCid);
    setPollingStationId(matching[0] ? String(matching[0].id) : "");
    if (!isEdit) {
      const cObj = constituencies.find((c) => c.id === newCid);
      if (cObj) setEpicNumber(generateEpicSuggestion(cObj.code));
    }
  };

  const handleSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (calculatedAge < 18) {
      setStep("personal");
      setError("Statutory rule: Elector must be at least 18 years of age.");
      return;
    }
    if (!/^[1-8]\d{4}-\d{7}-\d$/.test(formatCnicInput(cnicNumber))) {
      setStep("identity");
      setError("Enter a valid 13-digit Pakistan CNIC (e.g., 61101-4829104-1).");
      return;
    }
    if (!fullName.trim() || !guardianName.trim() || phone.trim().length < 7) {
      setStep("personal");
      setError("Please fill Full Legal Name, Father/Guardian Name, and Mobile Number.");
      return;
    }
    if (!houseNumber.trim() || !streetNumber.trim() || !permanentAddress.trim()) {
      setStep("address");
      setError("Please enter House #, Street #, and Permanent Address.");
      return;
    }
    const finalCurrAddr = sameAsPermanent ? permanentAddress : currentAddress;
    if (!finalCurrAddr.trim()) {
      setStep("address");
      setError("Please enter Current Address or check 'Same as permanent address'.");
      return;
    }
    if (voterMembersCount > familyMembersCount) {
      setStep("family");
      setError("Voter members count cannot exceed total family members.");
      return;
    }
    if (residencyStatus === "ABROAD" && (!abroadCountry.trim() || !abroadCity.trim())) {
      setStep("family");
      setError("Provide both Country and City when voter is living abroad.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const payload = {
        epicNumber,
        cnicNumber: formatCnicInput(cnicNumber),
        cnicIssueDate,
        cnicExpiryDate: cnicIsLifetime ? "2099-12-31" : cnicExpiryDate,
        cnicIsLifetime,
        cnicFamilyNumber,
        nadraVerified,
        nadraStatus,
        nadraTrackingId: nadraTrackingId || null,
        nadraRemarks: nadraRemarks || null,
        photoUrl: photoUrl || null,
        fullName,
        guardianName,
        dateOfBirth,
        gender,
        phone,
        email: email.trim() || null,
        houseNumber,
        streetNumber,
        sectorOrBlock: sectorOrBlock.trim() || null,
        permanentAddress,
        currentHouseNumber: sameAsPermanent ? houseNumber : currentHouseNumber || houseNumber,
        currentStreetNumber: sameAsPermanent ? streetNumber : currentStreetNumber || streetNumber,
        currentAddress: finalCurrAddr,
        postalCode,
        householdCode,
        ntnNumber: ntnNumber.trim() || null,
        isTaxFiler,
        educationLevel,
        educationDetail: educationDetail.trim() || null,
        occupation: occupation.trim() || null,
        businessName: businessName.trim() || null,
        memberFromDate,
        familyMembersCount: Number(familyMembersCount),
        voterMembersCount: Number(voterMembersCount),
        hasDisability,
        disabilityType: hasDisability ? disabilityType : "NONE",
        disabilityCertificateNo: hasDisability ? disabilityCertificateNo.trim() || null : null,
        disabilityNotes: hasDisability ? disabilityNotes.trim() || null : null,
        residencyStatus,
        abroadCountry: residencyStatus === "ABROAD" ? abroadCountry.trim() : null,
        abroadCity: residencyStatus === "ABROAD" ? abroadCity.trim() : null,
        isDeceased,
        dateOfDeath: isDeceased ? dateOfDeath || null : null,
        deathCertificateNo: isDeceased ? deathCertificateNo.trim() || null : null,
        constituencyId: Number(constituencyId),
        pollingStationId: pollingStationId ? Number(pollingStationId) : null,
        status: isDeceased ? "DECEASED" : status,
        voterCategory,
        partNumber,
        verificationNotes: verificationNotes.trim() || null,
        votedLastCycle: isDeceased ? false : votedLastCycle,
      };
      const url = isEdit ? `/api/voters/${voter!.id}` : "/api/voters";
      const method = isEdit ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.status === 401) {
        setError(data.error);
        openAuthModal();
        return;
      }
      if (!res.ok) throw new Error(data.error || "Unable to save voter record.");

      toast(isEdit ? "Voter dossier updated" : "Voter enrolled on constituency roll", {
        description: data.warning
          ? `${fullName} saved. Note: ${data.warning}`
          : `${fullName} (CNIC ${formatCnicInput(cnicNumber)}) persisted & hashed in audit ledger.`,
        tone: data.warning ? "warning" : "success",
      });
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save voter.");
    } finally {
      setSubmitting(false);
    }
  };

  const tabs: Array<{ id: FormStep; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: "identity", label: "Photo & CNIC", icon: IdCard },
    { id: "personal", label: "Personal & Tax", icon: Briefcase },
    { id: "address", label: "Addresses", icon: Home },
    { id: "family", label: "Family & Abroad", icon: Users },
    { id: "vital", label: "Vital / Notes", icon: HeartPulse },
  ];

  const stepIndex = tabs.findIndex((t) => t.id === step);

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-3 backdrop-blur-xs sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-6 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/20">
              <UserPlus className="h-4.5 w-4.5 text-emerald-300" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold tracking-tight">
                {isEdit ? `Edit Voter — ${voter?.fullName}` : "Register New Voter (ECP Form-21)"}
              </h2>
              <p className="text-xs text-slate-300">
                Complete CNIC, NADRA Verisys, Address, NTN, Education, Family, معذوری & Overseas profile
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Multi-step executive tab bar */}
        <div className="flex gap-1 overflow-x-auto border-b border-slate-200 bg-slate-50 px-4 pt-2.5 sm:px-6">
          {tabs.map((t, idx) => {
            const Icon = t.icon;
            const active = step === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setStep(t.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-t-xl border-x border-t px-3 py-2 text-xs font-semibold transition-all ${
                  active
                    ? "border-slate-200 bg-white text-blue-700 shadow-2xs"
                    : "border-transparent text-slate-500 hover:text-slate-900"
                }`}
              >
                <span
                  className={`flex h-4 w-4 items-center justify-center rounded-full font-mono text-[9px] font-bold ${
                    active ? "bg-blue-700 text-white" : "bg-slate-200 text-slate-600"
                  }`}
                >
                  {idx + 1}
                </span>
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 overflow-y-auto px-6 py-5">
            {error && (
              <div className="mb-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {error}
              </div>
            )}

            {/* STEP 1: PHOTO, CNIC, NADRA & CONSTITUENCY */}
            {step === "identity" && (
              <div className="space-y-5">
                {/* Picture Upload Card */}
                <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:items-center">
                  <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-slate-300 bg-white shadow-inner">
                    {camOpen ? (
                      <video ref={videoRef} playsInline muted className="h-full w-full object-cover" />
                    ) : photoUrl ? (
                      <img src={photoUrl} alt="Voter portrait" className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center text-slate-400">
                        <Camera className="h-6 w-6" />
                        <span className="mt-0.5 text-[9px] font-semibold">NO PHOTO</span>
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div>
                      <p className="text-xs font-bold text-slate-900">
                        Elector Official Portrait Picture
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Upload passport-style JPG/PNG, snap from live webcam, or use a studio reference.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100">
                        <Upload className="h-3.5 w-3.5 text-blue-600" /> Upload Picture
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={handlePhotoUpload}
                          className="hidden"
                        />
                      </label>
                      {camOpen ? (
                        <>
                          <button
                            type="button"
                            onClick={snapWebcam}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white"
                          >
                            <Camera className="h-3.5 w-3.5" /> Snap
                          </button>
                          <button
                            type="button"
                            onClick={stopCamera}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] text-slate-600"
                          >
                            <VideoOff className="h-3.5 w-3.5" />
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={openWebcam}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <Camera className="h-3.5 w-3.5 text-slate-500" /> Webcam Capture
                        </button>
                      )}
                      {photoUrl && (
                        <button
                          type="button"
                          onClick={() => setPhotoUrl("")}
                          className="text-[11px] font-semibold text-rose-600 hover:underline"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <span className="text-[10px] text-slate-400">Demo portraits:</span>
                      {SAMPLE_PORTRAITS.map((sp) => (
                        <button
                          key={sp.url}
                          type="button"
                          onClick={() => setPhotoUrl(sp.url)}
                          className={`rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${
                            photoUrl === sp.url
                              ? "border-blue-600 bg-blue-50 text-blue-700"
                              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                          }`}
                        >
                          {sp.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* CNIC + Issue & Expiry + NADRA Verify */}
                <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/30 p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-emerald-700" />
                      <span className="text-xs font-bold text-slate-900">
                        Pakistan CNIC & NADRA Verisys Verification
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={checkingNadra}
                      onClick={handleNadraPreCheck}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-[11px] font-bold text-white shadow-xs hover:bg-emerald-800 disabled:opacity-60"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {checkingNadra ? "Querying NADRA..." : "Verify CNIC with NADRA"}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        CNIC Number (13-digit) *
                      </label>
                      <input
                        required
                        value={cnicNumber}
                        onChange={(e) => {
                          setCnicNumber(formatCnicInput(e.target.value));
                          setNadraVerified(false);
                          setNadraStatus("UNVERIFIED");
                        }}
                        placeholder="61101-4829104-1"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-sm font-bold text-slate-900 focus:border-emerald-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        CNIC Issue Date *
                      </label>
                      <input
                        type="date"
                        required
                        value={cnicIssueDate}
                        onChange={(e) => setCnicIssueDate(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <div className="mb-1 flex items-center justify-between">
                        <label className="text-xs font-semibold text-slate-700">
                          CNIC Expiry Date *
                        </label>
                        <label className="inline-flex cursor-pointer items-center gap-1 text-[10px] font-semibold text-emerald-800">
                          <input
                            type="checkbox"
                            checked={cnicIsLifetime}
                            onChange={(e) => setCnicIsLifetime(e.target.checked)}
                            className="h-3 w-3 rounded border-slate-300"
                          />
                          Lifetime
                        </label>
                      </div>
                      <input
                        type="date"
                        required={!cnicIsLifetime}
                        disabled={cnicIsLifetime}
                        value={cnicIsLifetime ? "2099-12-31" : cnicExpiryDate}
                        onChange={(e) => setCnicExpiryDate(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm disabled:bg-slate-100 disabled:text-slate-400"
                      />
                    </div>
                  </div>

                  {nadraReceipt && (
                    <div className="mt-3 space-y-1.5 rounded-xl border border-slate-200 bg-white p-3 text-[11px]">
                      <div className="flex items-center justify-between">
                        <span
                          className={`inline-flex items-center gap-1 font-bold ${
                            nadraReceipt.verified ? "text-emerald-700" : "text-amber-700"
                          }`}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {nadraReceipt.status} · {nadraReceipt.provinceName}
                        </span>
                        <span className="font-mono text-[10px] text-slate-500">
                          {nadraReceipt.trackingId}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 gap-1 pt-1 sm:grid-cols-2">
                        {nadraReceipt.checks.map((ck) => (
                          <div key={ck.key} className="flex items-start gap-1.5 text-[10.5px]">
                            <span className={ck.passed ? "text-emerald-600" : "text-rose-600"}>
                              {ck.passed ? "✓" : "✗"}
                            </span>
                            <span className="text-slate-600">{ck.detail}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Constitutional Assignment */}
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Constituency (NA / PP / PS / PK) *
                    </label>
                    <select
                      required
                      value={constituencyId}
                      onChange={(e) => handleConstituencyChange(Number(e.target.value))}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    >
                      {constituencies.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.code} — {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Polling Station / Booth
                    </label>
                    <select
                      value={pollingStationId}
                      onChange={(e) => setPollingStationId(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    >
                      <option value="">Auto-assign primary booth</option>
                      {filteredStations.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.stationCode} — {s.wardNumber} ({s.name.split("—")[0].trim()})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Vote Serial / EPIC ID *
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        required
                        value={epicNumber}
                        onChange={(e) => setEpicNumber(e.target.value.toUpperCase())}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm uppercase focus:border-blue-600 focus:outline-none"
                      />
                      {!isEdit && (
                        <button
                          type="button"
                          onClick={() => {
                            const cObj = constituencies.find((c) => c.id === Number(constituencyId));
                            setEpicNumber(generateEpicSuggestion(cObj?.code ?? "NA-48"));
                          }}
                          className="shrink-0 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-slate-600 hover:bg-slate-100"
                          title="Generate ID"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Member From Date *
                      </label>
                      <input
                        type="date"
                        required
                        value={memberFromDate}
                        onChange={(e) => setMemberFromDate(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-sm focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Roll Status
                      </label>
                      <select
                        value={isDeceased ? "DECEASED" : status}
                        onChange={(e) => {
                          setStatus(e.target.value);
                          setIsDeceased(e.target.value === "DECEASED");
                        }}
                        className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-sm focus:border-blue-600 focus:outline-none"
                      >
                        <option value="VERIFIED">Verified</option>
                        <option value="PENDING">Pending Review</option>
                        <option value="TRANSFERRED">Vote Transferred</option>
                        <option value="FLAGGED">Flagged</option>
                        <option value="DECEASED">Deceased (Died)</option>
                        <option value="INACTIVE">Inactive</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 2: PERSONAL, MOBILE, NTN, EDUCATION & BUSINESS */}
            {step === "personal" && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Full Legal Name (As per CNIC) *
                    </label>
                    <input
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Muhammad Usman Qureshi"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Father / Husband / Guardian Name *
                    </label>
                    <input
                      required
                      value={guardianName}
                      onChange={(e) => setGuardianName(e.target.value)}
                      placeholder="Tariq Mahmood Qureshi"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="text-xs font-semibold text-slate-700">
                        Date of Birth *
                      </label>
                      <span
                        className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                          calculatedAge >= 18
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        Age: {calculatedAge} yrs {calculatedAge >= 18 ? "✓" : "✗ Under 18"}
                      </span>
                    </div>
                    <input
                      type="date"
                      required
                      value={dateOfBirth}
                      onChange={(e) => setDateOfBirth(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Gender *
                      </label>
                      <select
                        value={gender}
                        onChange={(e) => setGender(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                      >
                        <option value="MALE">Male (Odd CNIC)</option>
                        <option value="FEMALE">Female (Even CNIC)</option>
                        <option value="NON_BINARY">Transgender / Other</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Category
                      </label>
                      <select
                        value={voterCategory}
                        onChange={(e) => setVoterCategory(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                      >
                        <option value="GENERAL">General</option>
                        <option value="FIRST_TIME">First-Time</option>
                        <option value="SENIOR">Senior (65+)</option>
                        <option value="PWD">معذوری / Special</option>
                        <option value="SERVICE">Govt / Defense</option>
                        <option value="OVERSEAS">Overseas</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Mobile Number *
                    </label>
                    <input
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+92-300-5182940"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Email Address (Optional)
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@domain.pk"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Education, Business & NTN */}
                <div className="border-t border-slate-100 pt-4">
                  <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-blue-700">
                    Education, Profession, Business & FBR Tax (NTN)
                  </p>
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Education Qualification *
                      </label>
                      <select
                        value={educationLevel}
                        onChange={(e) => setEducationLevel(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                      >
                        {Object.entries(EDUCATION_LABELS).map(([k, label]) => (
                          <option key={k} value={k}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Degree / Institution Detail
                      </label>
                      <input
                        value={educationDetail}
                        onChange={(e) => setEducationDetail(e.target.value)}
                        placeholder="e.g. MBA Finance — LUMS / NUST"
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Business Name / Employer
                      </label>
                      <input
                        value={businessName}
                        onChange={(e) => setBusinessName(e.target.value)}
                        placeholder="e.g. Al-Noor Textiles & Exports Pvt Ltd"
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Occupation / Role
                      </label>
                      <input
                        value={occupation}
                        onChange={(e) => setOccupation(e.target.value)}
                        placeholder="e.g. Business Owner, Physician, Engineer"
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        NTN (National Tax Number)
                      </label>
                      <input
                        value={ntnNumber}
                        onChange={(e) => setNtnNumber(e.target.value)}
                        placeholder="e.g. 4189204-7"
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                    <div className="flex items-end pb-2">
                      <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
                        <input
                          type="checkbox"
                          checked={isTaxFiler}
                          onChange={(e) => setIsTaxFiler(e.target.checked)}
                          className="h-4 w-4 rounded border-slate-300 text-blue-700"
                        />
                        Active FBR ATL Tax Filer
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 3: STREET #, HOUSE #, PERMANENT & CURRENT ADDRESS */}
            {step === "address" && (
              <div className="space-y-5">
                <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
                  <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-slate-700">
                    Permanent Address (مستقل پتہ — As per CNIC)
                  </p>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        House # *
                      </label>
                      <input
                        required
                        value={houseNumber}
                        onChange={(e) => setHouseNumber(e.target.value)}
                        placeholder="14-B"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-sm focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Street # *
                      </label>
                      <input
                        required
                        value={streetNumber}
                        onChange={(e) => setStreetNumber(e.target.value)}
                        placeholder="St-22"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-sm focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Sector / Block
                      </label>
                      <input
                        value={sectorOrBlock}
                        onChange={(e) => setSectorOrBlock(e.target.value)}
                        placeholder="F-7/2 / Gulberg III"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Postal Code *
                      </label>
                      <input
                        required
                        value={postalCode}
                        onChange={(e) => setPostalCode(e.target.value)}
                        placeholder="44000"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-sm focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-4">
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Full Permanent Address *
                      </label>
                      <textarea
                        required
                        rows={2}
                        value={permanentAddress}
                        onChange={(e) => {
                          setPermanentAddress(e.target.value);
                          if (sameAsPermanent) setCurrentAddress(e.target.value);
                        }}
                        placeholder="House # 14-B, Street # St-22, Sector F-7/2, Islamabad"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Current Address */}
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
                      Current Address (موجودہ پتہ)
                    </p>
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
                      <input
                        type="checkbox"
                        checked={sameAsPermanent}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setSameAsPermanent(checked);
                          if (checked) {
                            setCurrentHouseNumber(houseNumber);
                            setCurrentStreetNumber(streetNumber);
                            setCurrentAddress(permanentAddress);
                          }
                        }}
                        className="h-4 w-4 rounded border-slate-300 text-blue-700"
                      />
                      Same as Permanent Address
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Current House #
                      </label>
                      <input
                        disabled={sameAsPermanent}
                        value={sameAsPermanent ? houseNumber : currentHouseNumber}
                        onChange={(e) => setCurrentHouseNumber(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm disabled:bg-slate-50 disabled:text-slate-400"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Current Street #
                      </label>
                      <input
                        disabled={sameAsPermanent}
                        value={sameAsPermanent ? streetNumber : currentStreetNumber}
                        onChange={(e) => setCurrentStreetNumber(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm disabled:bg-slate-50 disabled:text-slate-400"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Block / Part Code
                      </label>
                      <input
                        value={partNumber}
                        onChange={(e) => setPartNumber(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm"
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-3">
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Full Current Address *
                      </label>
                      <textarea
                        required={!sameAsPermanent}
                        disabled={sameAsPermanent}
                        rows={2}
                        value={sameAsPermanent ? permanentAddress : currentAddress}
                        onChange={(e) => setCurrentAddress(e.target.value)}
                        placeholder="Current residential or overseas mailing address..."
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm disabled:bg-slate-50 disabled:text-slate-400"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 4: FAMILY, ABROAD RESIDENCY & معذوری */}
            {step === "family" && (
              <div className="space-y-5">
                {/* CNIC Family / FRC Section */}
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                  <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-slate-700">
                    CNIC Family Registration (NADRA FRC) & Counts
                  </p>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="col-span-2 sm:col-span-1">
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        FRC Family # *
                      </label>
                      <input
                        required
                        value={cnicFamilyNumber}
                        onChange={(e) => setCnicFamilyNumber(e.target.value.toUpperCase())}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs uppercase"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Household ID *
                      </label>
                      <input
                        required
                        value={householdCode}
                        onChange={(e) => setHouseholdCode(e.target.value.toUpperCase())}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs uppercase"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Family Members *
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={60}
                        required
                        value={familyMembersCount}
                        onChange={(e) => setFamilyMembersCount(Number(e.target.value))}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-sm font-bold"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Voter Members *
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={familyMembersCount}
                        required
                        value={voterMembersCount}
                        onChange={(e) => setVoterMembersCount(Number(e.target.value))}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-sm font-bold text-blue-700"
                      />
                    </div>
                  </div>
                  <p className="mt-2 text-[11px] text-slate-500">
                    Individual CNIC / B-Form family tree members can also be linked & edited inside
                    the voter&apos;s dossier under the <strong>Family (CNIC)</strong> tab.
                  </p>
                </div>

                {/* Currently in Pakistan vs Abroad */}
                <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/30 p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                      <Globe2 className="h-4 w-4 text-indigo-700" />
                      Current Residency: In Pakistan or Abroad?
                    </span>
                    <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5">
                      <button
                        type="button"
                        onClick={() => setResidencyStatus("IN_PAKISTAN")}
                        className={`rounded-lg px-3 py-1 text-xs font-semibold transition-all ${
                          residencyStatus === "IN_PAKISTAN"
                            ? "bg-emerald-700 text-white"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        In Pakistan
                      </button>
                      <button
                        type="button"
                        onClick={() => setResidencyStatus("ABROAD")}
                        className={`rounded-lg px-3 py-1 text-xs font-semibold transition-all ${
                          residencyStatus === "ABROAD"
                            ? "bg-indigo-700 text-white"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        Abroad (Overseas)
                      </button>
                    </div>
                  </div>

                  {residencyStatus === "ABROAD" ? (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Country (Abroad) *
                        </label>
                        <input
                          list="abroad-country-list"
                          required
                          value={abroadCountry}
                          onChange={(e) => {
                            const nextCountry = e.target.value;
                            setAbroadCountry(nextCountry);
                            const presetCities = ABROAD_COUNTRIES[nextCountry];
                            if (presetCities?.length) setAbroadCity(presetCities[0]);
                          }}
                          placeholder="e.g. United Arab Emirates"
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-600 focus:outline-none"
                        />
                        <datalist id="abroad-country-list">
                          {Object.keys(ABROAD_COUNTRIES).map((c) => (
                            <option key={c} value={c} />
                          ))}
                        </datalist>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          City (Abroad) *
                        </label>
                        <input
                          list="abroad-city-list"
                          required
                          value={abroadCity}
                          onChange={(e) => setAbroadCity(e.target.value)}
                          placeholder="e.g. Dubai, Riyadh, London"
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-600 focus:outline-none"
                        />
                        <datalist id="abroad-city-list">
                          {countryCities.map((city) => (
                            <option key={city} value={city} />
                          ))}
                        </datalist>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Voter is currently residing inside Pakistan at their registered constituency
                      address.
                    </p>
                  )}
                </div>

                {/* معذوری (Disability) */}
                <div className="rounded-2xl border border-violet-200/80 bg-violet-50/30 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Accessibility className="h-4.5 w-4.5 text-violet-700" />
                      <div>
                        <p className="text-xs font-bold text-slate-900">
                          Disability Status /{" "}
                          <span className="font-urdu text-sm text-violet-900" dir="rtl">
                            معذوری
                          </span>
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Flags priority wheelchair access, Braille ballot, or home postal ballot
                          eligibility
                        </p>
                      </div>
                    </div>
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-violet-200 bg-white px-3 py-1.5 text-xs font-bold text-violet-900">
                      <input
                        type="checkbox"
                        checked={hasDisability}
                        onChange={(e) => setHasDisability(e.target.checked)}
                        className="h-4 w-4 rounded border-violet-300 text-violet-700"
                      />
                      Has Disability (ہاں)
                    </label>
                  </div>

                  {hasDisability && (
                    <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Disability Type / معذوری کی قسم
                        </label>
                        <select
                          value={disabilityType}
                          onChange={(e) => setDisabilityType(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium"
                        >
                          {Object.entries(DISABILITY_LABELS)
                            .filter(([k]) => k !== "NONE")
                            .map(([k, v]) => (
                              <option key={k} value={k}>
                                {v.en} — {v.ur}
                              </option>
                            ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          NADRA Special CNIC / Cert #
                        </label>
                        <input
                          value={disabilityCertificateNo}
                          onChange={(e) => setDisabilityCertificateNo(e.target.value)}
                          placeholder="NADRA-PWD-2024-4182"
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Polling Station Accommodation Notes
                        </label>
                        <input
                          value={disabilityNotes}
                          onChange={(e) => setDisabilityNotes(e.target.value)}
                          placeholder="Ground-floor wheelchair ramp / companion assistance..."
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* STEP 5: VITAL STATUS (DIED) & NOTES */}
            {step === "vital" && (
              <div className="space-y-5">
                <div className="rounded-2xl border border-rose-200/80 bg-rose-50/40 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold text-rose-950">
                        Vital Record: Deceased (Died / وفات)
                      </p>
                      <p className="text-[11px] text-rose-800/80">
                        Retains historical record for constitutional audit while locking ballot
                        eligibility.
                      </p>
                    </div>
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-bold text-rose-800">
                      <input
                        type="checkbox"
                        checked={isDeceased}
                        onChange={(e) => {
                          setIsDeceased(e.target.checked);
                          if (e.target.checked) setStatus("DECEASED");
                          else if (status === "DECEASED") setStatus("PENDING");
                        }}
                        className="h-4 w-4 rounded border-rose-300 text-rose-700"
                      />
                      Mark Deceased (Died)
                    </label>
                  </div>

                  {isDeceased && (
                    <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-rose-900">
                          Date of Death
                        </label>
                        <input
                          type="date"
                          value={dateOfDeath}
                          onChange={(e) => setDateOfDeath(e.target.value)}
                          className="w-full rounded-xl border border-rose-200 bg-white px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-rose-900">
                          NADRA CRMS / Death Certificate #
                        </label>
                        <input
                          value={deathCertificateNo}
                          onChange={(e) => setDeathCertificateNo(e.target.value)}
                          placeholder="CRMS-DC-2026-84120"
                          className="w-full rounded-xl border border-rose-200 bg-white px-3 py-2 font-mono text-sm"
                        />
                      </div>
                    </div>
                  )}
                </div>

                <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={votedLastCycle}
                    disabled={isDeceased}
                    onChange={(e) => setVotedLastCycle(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-700"
                  />
                  Elector cast ballot in prior general election cycle
                </label>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Returning Officer / Field Enumeration Remarks
                  </label>
                  <textarea
                    rows={4}
                    value={verificationNotes}
                    onChange={(e) => setVerificationNotes(e.target.value)}
                    placeholder="Document verification proof references, block enumerator remarks, or transfer notes..."
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Sticky Footer with Step Navigation */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
            <div className="flex items-center gap-2">
              {stepIndex > 0 && (
                <button
                  type="button"
                  onClick={() => setStep(tabs[stepIndex - 1].id)}
                  className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  ← Previous
                </button>
              )}
              {stepIndex < tabs.length - 1 && (
                <button
                  type="button"
                  onClick={() => setStep(tabs[stepIndex + 1].id)}
                  className="rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                >
                  Next: {tabs[stepIndex + 1].label} →
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || calculatedAge < 18}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-slate-800 disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5" />
                {submitting
                  ? "Saving..."
                  : isEdit
                  ? "Save Voter Dossier"
                  : "Register Voter"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
