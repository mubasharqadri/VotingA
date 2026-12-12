export function formatNumber(n: number | string | null | undefined): string {
  const num = typeof n === "string" ? Number(n) : (n ?? 0);
  if (!Number.isFinite(num)) return "0";
  return new Intl.NumberFormat("en-US").format(num);
}

export function formatPct(n: number | string | null | undefined, digits = 1): string {
  const num = typeof n === "string" ? Number(n) : (n ?? 0);
  if (!Number.isFinite(num)) return "0.0%";
  return `${num.toFixed(digits)}%`;
}

export function formatDate(iso: string | Date | null | undefined): string {
  if (!iso) return "—";
  const d = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return String(iso);
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  }).format(d);
}

export function formatDateTime(iso: string | Date | null | undefined): string {
  if (!iso) return "—";
  const d = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return String(iso);
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function computeAgeFromDob(dob: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dob.trim());
  if (!match) return 18;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const now = new Date();
  let age = now.getFullYear() - year;
  const mDiff = now.getMonth() - month;
  if (mDiff < 0 || (mDiff === 0 && now.getDate() < day)) {
    age--;
  }
  return Math.max(0, Math.min(120, age));
}

export function computeTenureLabel(fromDate: string | null | undefined): string {
  if (!fromDate || !/^\d{4}-\d{2}-\d{2}$/.test(fromDate)) return "—";
  const start = new Date(`${fromDate}T00:00:00Z`);
  const now = new Date();
  let months = (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth());
  if (months < 0) return "New Member";
  const years = Math.floor(months / 12);
  months = months % 12;
  if (years === 0) return `${Math.max(1, months)} mo${months === 1 ? "" : "s"}`;
  if (months === 0) return `${years} yr${years === 1 ? "" : "s"}`;
  return `${years} yr${years === 1 ? "" : "s"} ${months} mo`;
}

export function formatCnicInput(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 13);
  if (digits.length <= 5) return digits;
  if (digits.length <= 12) return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12)}`;
}

export function maskCnic(cnic: string | null | undefined): string {
  if (!cnic) return "•••••-•••••••-•";
  const formatted = formatCnicInput(cnic);
  if (formatted.length < 15) return `•••••-${formatted.slice(-4)}`;
  return `${formatted.slice(0, 5)}-••••${formatted.slice(10)}`;
}

export function generateCnicSuggestion(provincePrefix = "35202", gender = "MALE"): string {
  const mid = String(Math.floor(1000000 + Math.random() * 8999999));
  const lastOptions = gender === "FEMALE" ? [2, 4, 6, 8] : [1, 3, 5, 7, 9];
  const last = lastOptions[Math.floor(Math.random() * lastOptions.length)];
  return `${provincePrefix.slice(0, 5).padEnd(5, "1")}-${mid}-${last}`;
}

export function generateEpicSuggestion(constituencyCode = "NA-128"): string {
  const digits = constituencyCode.replace(/\D/g, "").slice(0, 3).padStart(3, "1");
  const rand = Math.floor(100000 + Math.random() * 899999);
  return `ECP-${digits}-${rand}`;
}

export function isCnicExpired(expiryDate: string | null | undefined, isLifetime = false): boolean {
  if (isLifetime || !expiryDate || !/^\d{4}-\d{2}-\d{2}$/.test(expiryDate)) return false;
  return new Date(`${expiryDate}T23:59:59Z`).getTime() < Date.now();
}

export function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? "" : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function maskPhone(phone: string): string {
  const clean = phone.trim();
  if (clean.length <= 4) return "••••";
  return `${clean.slice(0, Math.min(6, clean.length - 4))}••••${clean.slice(-4)}`;
}

export const VOTER_STATUS_META: Record<
  string,
  { label: string; bg: string; text: string; dot: string; border: string }
> = {
  VERIFIED: {
    label: "Verified",
    bg: "bg-emerald-50",
    text: "text-emerald-800",
    dot: "bg-emerald-500",
    border: "border-emerald-200/80",
  },
  PENDING: {
    label: "Pending Review",
    bg: "bg-amber-50",
    text: "text-amber-800",
    dot: "bg-amber-500",
    border: "border-amber-200/80",
  },
  TRANSFERRED: {
    label: "Vote Transferred",
    bg: "bg-sky-50",
    text: "text-sky-800",
    dot: "bg-sky-500",
    border: "border-sky-200/80",
  },
  FLAGGED: {
    label: "Flagged",
    bg: "bg-rose-50",
    text: "text-rose-800",
    dot: "bg-rose-500",
    border: "border-rose-200/80",
  },
  DECEASED: {
    label: "Deceased (Died)",
    bg: "bg-zinc-900",
    text: "text-zinc-100",
    dot: "bg-rose-400",
    border: "border-zinc-700",
  },
  INACTIVE: {
    label: "Inactive",
    bg: "bg-slate-100",
    text: "text-slate-700",
    dot: "bg-slate-400",
    border: "border-slate-200",
  },
};

export const NADRA_STATUS_META: Record<
  string,
  { label: string; bg: string; text: string; border: string }
> = {
  VERIFIED: {
    label: "NADRA Verified",
    bg: "bg-emerald-50",
    text: "text-emerald-800",
    border: "border-emerald-200",
  },
  PENDING: {
    label: "NADRA Pending",
    bg: "bg-amber-50",
    text: "text-amber-800",
    border: "border-amber-200",
  },
  EXPIRED: {
    label: "CNIC Expired",
    bg: "bg-orange-50",
    text: "text-orange-800",
    border: "border-orange-200",
  },
  MISMATCH: {
    label: "NADRA Mismatch",
    bg: "bg-rose-50",
    text: "text-rose-800",
    border: "border-rose-200",
  },
  UNVERIFIED: {
    label: "Unverified",
    bg: "bg-slate-100",
    text: "text-slate-600",
    border: "border-slate-200",
  },
};

export const BIOMETRIC_STATUS_META: Record<
  string,
  { label: string; bg: string; text: string; border: string }
> = {
  VERIFIED: {
    label: "Verified",
    bg: "bg-emerald-50",
    text: "text-emerald-800",
    border: "border-emerald-200",
  },
  ENROLLED: {
    label: "Enrolled",
    bg: "bg-blue-50",
    text: "text-blue-800",
    border: "border-blue-200",
  },
  MISMATCH: {
    label: "Mismatch",
    bg: "bg-rose-50",
    text: "text-rose-800",
    border: "border-rose-200",
  },
  NOT_ENROLLED: {
    label: "Not Captured",
    bg: "bg-slate-100",
    text: "text-slate-600",
    border: "border-slate-200",
  },
};

export const CONSTITUENCY_STATUS_META: Record<
  string,
  { label: string; bg: string; text: string; dot: string; border: string }
> = {
  ACTIVE: {
    label: "Active Roll",
    bg: "bg-emerald-50",
    text: "text-emerald-800",
    dot: "bg-emerald-500",
    border: "border-emerald-200/80",
  },
  DELIMITATION_REVIEW: {
    label: "Delimitation Review",
    bg: "bg-amber-50",
    text: "text-amber-800",
    dot: "bg-amber-500",
    border: "border-amber-200/80",
  },
  SEALED: {
    label: "Roll Sealed",
    bg: "bg-slate-100",
    text: "text-slate-700",
    dot: "bg-slate-600",
    border: "border-slate-300",
  },
};

export const STATION_STATUS_META: Record<
  string,
  { label: string; bg: string; text: string; dot: string; border: string }
> = {
  READY: {
    label: "Ready",
    bg: "bg-emerald-50",
    text: "text-emerald-800",
    dot: "bg-emerald-500",
    border: "border-emerald-200/80",
  },
  INSPECTION: {
    label: "Inspection",
    bg: "bg-amber-50",
    text: "text-amber-800",
    dot: "bg-amber-500",
    border: "border-amber-200/80",
  },
  MAINTENANCE: {
    label: "Maintenance",
    bg: "bg-rose-50",
    text: "text-rose-800",
    dot: "bg-rose-500",
    border: "border-rose-200/80",
  },
};

export const TIER_LABELS: Record<string, string> = {
  PARLIAMENTARY: "National Assembly (NA)",
  ASSEMBLY: "Provincial Assembly (PP/PS/PK)",
  MUNICIPAL: "Local Govt / UC Ward",
};

export const RESERVATION_LABELS: Record<string, string> = {
  GENERAL: "General Open Seat",
  RESERVED_A: "Minority / Reserved",
  RESERVED_B: "Special Rural Quota",
  WOMEN_QUOTA: "Women Reserved Seat",
};

export const CATEGORY_LABELS: Record<string, string> = {
  GENERAL: "General Elector",
  FIRST_TIME: "First-Time Voter",
  SENIOR: "Senior Citizen",
  PWD: "معذوری / Special Person",
  SERVICE: "Govt / Defense Service",
  OVERSEAS: "Overseas Pakistani",
};

export const GENDER_LABELS: Record<string, string> = {
  FEMALE: "Female",
  MALE: "Male",
  NON_BINARY: "Transgender / Other",
};

export const EDUCATION_LABELS: Record<string, string> = {
  UNFORMAL: "No Formal / Basic Literacy",
  PRIMARY: "Primary (Grade 5)",
  MIDDLE: "Middle (Grade 8)",
  MATRIC: "Matriculation / O-Level",
  INTERMEDIATE: "Intermediate / FA / FSc / A-Level",
  DIPLOMA: "Technical Diploma / DAE",
  BACHELORS: "Bachelor's (BA / BS / BBA / LLB)",
  MASTERS: "Master's (MA / MS / MBA)",
  MPHIL_PHD: "M.Phil / PhD / Doctorate",
  RELIGIOUS: "Dars-e-Nizami / Madrassa",
};

export const DISABILITY_LABELS: Record<string, { en: string; ur: string }> = {
  NONE: { en: "None", ur: "کوئی نہیں" },
  PHYSICAL_MOBILITY: { en: "Physical / Mobility", ur: "جسمانی معذوری" },
  VISUAL: { en: "Visual Impairment", ur: "بصارت کی معذوری" },
  HEARING: { en: "Hearing Impairment", ur: "سماعت کی معذوری" },
  SPEECH: { en: "Speech Impairment", ur: "گویائی کی معذوری" },
  INTELLECTUAL: { en: "Intellectual / Cognitive", ur: "ذہنی معذوری" },
  MULTIPLE: { en: "Multiple Disabilities", ur: "متعدد معذوریاں" },
};

export const RELATION_LABELS: Record<string, string> = {
  SPOUSE: "Spouse (Husband / Wife)",
  FATHER: "Father",
  MOTHER: "Mother",
  SON: "Son",
  DAUGHTER: "Daughter",
  BROTHER: "Brother",
  SISTER: "Sister",
  GRANDPARENT: "Grandparent",
  OTHER: "Dependent / Relative",
};

export const FINGER_LABELS: Record<string, string> = {
  RIGHT_THUMB: "Right Thumb (دائیں انگوٹھا)",
  LEFT_THUMB: "Left Thumb (بائیں انگوٹھا)",
  RIGHT_INDEX: "Right Index Finger",
  LEFT_INDEX: "Left Index Finger",
};

export const ABROAD_COUNTRIES: Record<string, string[]> = {
  "United Arab Emirates": ["Dubai", "Abu Dhabi", "Sharjah", "Ajman"],
  "Saudi Arabia": ["Riyadh", "Jeddah", "Dammam", "Madinah", "Makkah"],
  "United Kingdom": ["London", "Manchester", "Birmingham", "Bradford", "Glasgow"],
  "United States": ["New York", "Houston", "Chicago", "Dallas", "San Jose"],
  Canada: ["Toronto", "Mississauga", "Vancouver", "Calgary", "Ottawa"],
  Qatar: ["Doha", "Al Wakrah", "Lusail"],
  Oman: ["Muscat", "Salalah", "Sohar"],
  Bahrain: ["Manama", "Muharraq"],
  Germany: ["Berlin", "Munich", "Frankfurt", "Hamburg"],
  Australia: ["Sydney", "Melbourne", "Brisbane", "Perth"],
  Malaysia: ["Kuala Lumpur", "Penang", "Johor Bahru"],
  Turkey: ["Istanbul", "Ankara", "Izmir"],
  Italy: ["Milan", "Rome", "Brescia"],
  Spain: ["Barcelona", "Madrid", "Valencia"],
  Norway: ["Oslo", "Bergen"],
};

export const ROLE_LABELS: Record<string, string> = {
  CHIEF_ADMIN: "Chief Election Commissioner",
  DISTRICT_OFFICER: "District Returning Officer",
  AUDITOR: "Compliance Auditor",
};

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}
