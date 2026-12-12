import "dotenv/config";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { count, eq } from "drizzle-orm";
import { db } from "./index";
import {
  auditLogs,
  constituencies,
  pollingStations,
  transferRequests,
  users,
  voterFamilyMembers,
  voters,
} from "./schema";

const CONSTITUENCY_SEEDS = [
  {
    code: "NA-48",
    name: "Islamabad-III Federal Central",
    stateOrRegion: "Islamabad ICT",
    cnicPrefix: "61101",
    city: "Islamabad",
    sectors: ["Sector F-6/2", "Sector F-7/1", "Sector F-8/3", "Sector G-6/3", "Sector E-7"],
    tier: "PARLIAMENTARY",
    reservationType: "GENERAL",
    returningOfficer: "Dr. Tariq Mehmood",
    officerContact: "t.mehmood@civitasroll.gov.pk",
    targetPopulation: 24,
    pollingWardsCount: 18,
    historicalTurnoutPct: "64.80",
    areaSqKm: "148.20",
    status: "ACTIVE",
    mapCol: 2,
    mapRow: 0,
    description:
      "Federal capital parliamentary constituency encompassing Constitution Avenue, diplomatic enclave, and central urban sectors.",
  },
  {
    code: "NA-56",
    name: "Rawalpindi-V Cantonment & City",
    stateOrRegion: "Punjab",
    cnicPrefix: "37405",
    city: "Rawalpindi",
    sectors: ["Chaklala Scheme III", "Satellite Town", "Saddar Cantt", "Bahria Town Ph-4"],
    tier: "PARLIAMENTARY",
    reservationType: "GENERAL",
    returningOfficer: "Salman Qureshi",
    officerContact: "s.qureshi@civitasroll.gov.pk",
    targetPopulation: 20,
    pollingWardsCount: 15,
    historicalTurnoutPct: "58.40",
    areaSqKm: "194.60",
    status: "ACTIVE",
    mapCol: 3,
    mapRow: 0,
    description:
      "Twin-city strategic parliamentary seat with high civil service and veteran representation.",
  },
  {
    code: "NA-128",
    name: "Lahore-XII Gulberg & Model Town",
    stateOrRegion: "Punjab",
    cnicPrefix: "35202",
    city: "Lahore",
    sectors: ["Gulberg III", "Model Town Block H", "DHA Phase 5", "Garden Town", "Cavalry Ground"],
    tier: "PARLIAMENTARY",
    reservationType: "GENERAL",
    returningOfficer: "Ayesha Siddiqui",
    officerContact: "a.siddiqui@civitasroll.gov.pk",
    targetPopulation: 24,
    pollingWardsCount: 20,
    historicalTurnoutPct: "61.90",
    areaSqKm: "92.40",
    status: "ACTIVE",
    mapCol: 3,
    mapRow: 1,
    description:
      "Premier metropolitan Lahore constituency spanning commercial avenues, academic campuses, and established residential blocks.",
  },
  {
    code: "PP-161",
    name: "Lahore Provincial-XVII Cantt",
    stateOrRegion: "Punjab",
    cnicPrefix: "35201",
    city: "Lahore",
    sectors: ["Johar Town Block G", "Faisal Town", "DHA Phase 3", "Township Sector B"],
    tier: "ASSEMBLY",
    reservationType: "WOMEN_QUOTA",
    returningOfficer: "Nadia Rehman",
    officerContact: "n.rehman@civitasroll.gov.pk",
    targetPopulation: 18,
    pollingWardsCount: 14,
    historicalTurnoutPct: "57.20",
    areaSqKm: "54.10",
    status: "ACTIVE",
    mapCol: 4,
    mapRow: 1,
    description:
      "Provincial assembly constituency featuring active university youth and commercial trade associations.",
  },
  {
    code: "NA-71",
    name: "Sialkot-II Industrial Belt",
    stateOrRegion: "Punjab",
    cnicPrefix: "34603",
    city: "Sialkot",
    sectors: ["Model Town Sialkot", "Cantt Road", "Paris Road", "Defence Homes"],
    tier: "PARLIAMENTARY",
    reservationType: "GENERAL",
    returningOfficer: "Ch. Kamran Bajwa",
    officerContact: "k.bajwa@civitasroll.gov.pk",
    targetPopulation: 16,
    pollingWardsCount: 12,
    historicalTurnoutPct: "59.60",
    areaSqKm: "310.00",
    status: "ACTIVE",
    mapCol: 4,
    mapRow: 0,
    description:
      "Export manufacturing hub with high FBR NTN filer ratio and strong overseas diaspora connections.",
  },
  {
    code: "NA-104",
    name: "Faisalabad-X Peoples Colony",
    stateOrRegion: "Punjab",
    cnicPrefix: "33100",
    city: "Faisalabad",
    sectors: ["Peoples Colony No. 1", "Madina Town", "D-Ground", "Susan Road"],
    tier: "PARLIAMENTARY",
    reservationType: "GENERAL",
    returningOfficer: "Imran Virk",
    officerContact: "i.virk@civitasroll.gov.pk",
    targetPopulation: 18,
    pollingWardsCount: 15,
    historicalTurnoutPct: "56.30",
    areaSqKm: "242.80",
    status: "ACTIVE",
    mapCol: 2,
    mapRow: 1,
    description:
      "Major textile and industrial constituency undergoing full biometric polling booth modernization.",
  },
  {
    code: "NA-148",
    name: "Multan-I Cantt & Bosan Road",
    stateOrRegion: "Punjab",
    cnicPrefix: "36302",
    city: "Multan",
    sectors: ["Model Town Multan", "Gulgasht Colony", "Cantt Avenue", "Shah Rukn-e-Alam"],
    tier: "PARLIAMENTARY",
    reservationType: "RESERVED_B",
    returningOfficer: "Makhdoom Faisal Gillani",
    officerContact: "f.gillani@civitasroll.gov.pk",
    targetPopulation: 16,
    pollingWardsCount: 13,
    historicalTurnoutPct: "54.70",
    areaSqKm: "388.50",
    status: "DELIMITATION_REVIEW",
    mapCol: 2,
    mapRow: 2,
    description:
      "Southern Punjab heritage and agricultural district under census delimitation boundary review.",
  },
  {
    code: "NA-241",
    name: "Karachi South-III Clifton & DHA",
    stateOrRegion: "Sindh",
    cnicPrefix: "42301",
    city: "Karachi",
    sectors: ["Clifton Block 4", "DHA Phase 6", "PECHS Block 2", "Bath Island", "Civil Lines"],
    tier: "PARLIAMENTARY",
    reservationType: "GENERAL",
    returningOfficer: "Zafarullah Memon",
    officerContact: "z.memon@civitasroll.gov.pk",
    targetPopulation: 22,
    pollingWardsCount: 19,
    historicalTurnoutPct: "51.80",
    areaSqKm: "84.90",
    status: "ACTIVE",
    mapCol: 3,
    mapRow: 2,
    description:
      "Coastal commercial capital constituency hosting national financial headquarters, maritime port authority, and expatriate families.",
  },
  {
    code: "PS-110",
    name: "Karachi Provincial South-V",
    stateOrRegion: "Sindh",
    cnicPrefix: "42201",
    city: "Karachi",
    sectors: ["Gulshan-e-Iqbal Blk 13", "Bahadurabad", "KDA Scheme 1", "Tariq Road"],
    tier: "ASSEMBLY",
    reservationType: "WOMEN_QUOTA",
    returningOfficer: "Shazia Soomro",
    officerContact: "s.soomro@civitasroll.gov.pk",
    targetPopulation: 16,
    pollingWardsCount: 12,
    historicalTurnoutPct: "49.50",
    areaSqKm: "42.70",
    status: "SEALED",
    mapCol: 4,
    mapRow: 2,
    description:
      "Electoral roll finalized and sealed ahead of the scheduled provincial bye-election verification.",
  },
  {
    code: "NA-31",
    name: "Peshawar-IV University & Hayatabad",
    stateOrRegion: "Khyber Pakhtunkhwa",
    cnicPrefix: "17301",
    city: "Peshawar",
    sectors: ["Hayatabad Phase 3", "University Town", "Warsak Road", "Peshawar Cantt"],
    tier: "PARLIAMENTARY",
    reservationType: "GENERAL",
    returningOfficer: "Dr. Arbab Waqar",
    officerContact: "a.waqar@civitasroll.gov.pk",
    targetPopulation: 18,
    pollingWardsCount: 16,
    historicalTurnoutPct: "53.90",
    areaSqKm: "218.30",
    status: "ACTIVE",
    mapCol: 1,
    mapRow: 0,
    description:
      "Provincial capital parliamentary seat linking historic academic corridors and modern township phases.",
  },
  {
    code: "PK-78",
    name: "Peshawar City-VII Provincial",
    stateOrRegion: "Khyber Pakhtunkhwa",
    cnicPrefix: "17302",
    city: "Peshawar",
    sectors: ["Gulbahar Colony", "Tehkal Bala", "Regi Model Town", "Kohat Road"],
    tier: "MUNICIPAL",
    reservationType: "GENERAL",
    returningOfficer: "Bilal Khattak",
    officerContact: "b.khattak@civitasroll.gov.pk",
    targetPopulation: 14,
    pollingWardsCount: 10,
    historicalTurnoutPct: "52.10",
    areaSqKm: "114.00",
    status: "ACTIVE",
    mapCol: 0,
    mapRow: 0,
    description:
      "High-density urban local ward prioritizing NADRA FRC family linkage and accessible polling facilities.",
  },
  {
    code: "NA-263",
    name: "Quetta-II Jinnah Town & Cantt",
    stateOrRegion: "Balochistan",
    cnicPrefix: "54400",
    city: "Quetta",
    sectors: ["Jinnah Town", "Model Town Quetta", "Zarghoon Road", "Samungli Housing"],
    tier: "PARLIAMENTARY",
    reservationType: "RESERVED_A",
    returningOfficer: "Mirza Jahangir Baloch",
    officerContact: "j.baloch@civitasroll.gov.pk",
    targetPopulation: 14,
    pollingWardsCount: 11,
    historicalTurnoutPct: "47.60",
    areaSqKm: "612.40",
    status: "ACTIVE",
    mapCol: 0,
    mapRow: 2,
    description:
      "Balochistan provincial capital seat supported by mobile NADRA registration vans and disability assistance booths.",
  },
];

const MALE_FIRST = [
  "Muhammad Ahmed", "Usman", "Bilal", "Hamza", "Faisal", "Kamran", "Tariq", "Imran",
  "Salman", "Hassan", "Zain", "Saad", "Adnan", "Waqas", "Shahzad", "Kashif",
  "Haris", "Noman", "Danish", "Farhan", "Asad", "Umer", "Junaid", "Rizwan",
  "Arslan", "Taimoor", "Zubair", "Sohail", "Abdul Rehman", "Mustafa", "Fahad", "Yasir",
];
const FEMALE_FIRST = [
  "Ayesha", "Fatima", "Zainab", "Sana", "Hina", "Maryam", "Amna", "Sadia",
  "Nadia", "Khadija", "Rabia", "Maham", "Areeba", "Iqra", "Bushra", "Samina",
  "Shazia", "Farah", "Sidra", "Anum", "Nimra", "Humaira", "Mehwish", "Tahira",
  "Rubina", "Lubna", "Noor-ul-Ain", "Hira", "Minal", "Uzma", "Saima", "Kiran",
];
const NB_FIRST = ["Noor", "Kiran", "Chanda", "Mehak", "Rani", "Saima"];
const LAST_NAMES = [
  "Khan", "Malik", "Sheikh", "Qureshi", "Siddiqui", "Chaudhry", "Butt", "Raja",
  "Abbasi", "Rizvi", "Hussain", "Mirza", "Javed", "Dar", "Cheema", "Bajwa",
  "Afridi", "Khattak", "Memon", "Bhutto", "Soomro", "Baloch", "Gillani", "Hashmi",
  "Zaidi", "Shah", "Akram", "Mahmood", "Anwar", "Iqbal", "Farooq", "Gondal",
  "Warraich", "Virk", "Niazi", "Lodhi", "Kazmi", "Naqvi", "Kiani", "Awan",
];

const OCCUPATIONS = [
  { occ: "Business Owner", biz: ["Al-Noor Textiles & Exports", "Crescent Trading Co.", "Indus Engineering Works", "PakStar Surgical Instruments", "Margalla Builders & Developers", "Lahore Heritage Foods", "Karachi Marine Logistics", "Prime Auto Solutions", "Ravi Agro Industries", "Zainab Pharma Distributors", "Frontier Carpet Emporium", "GreenValley Cold Storage"] },
  { occ: "Software Architect", biz: ["Apex Digital Systems Pvt Ltd", "NetSol Cloud Partners", "Margalla Tech Labs", "Indus AI Ventures"] },
  { occ: "Medical Physician", biz: ["Shifa Care Clinic", "City Heart & Diagnostics", "Al-Rehman Medical Center"] },
  { occ: "Advocate High Court", biz: ["Chambers of Justice & Associates", "Lexicon Corporate Law", "Constitutional Law Forum"] },
  { occ: "Civil Servant", biz: ["Federal Board of Revenue", "Ministry of Commerce", "Provincial Irrigation Dept", "ECP District Office"] },
  { occ: "University Professor", biz: ["NUST Engineering Faculty", "LUMS Business School", "University of Punjab", "IBA Karachi"] },
  { occ: "Chartered Accountant", biz: ["Horizon Audit & Tax Advisory", "Siddiqi & Co. Chartered Accountants"] },
  { occ: "Homemaker", biz: [""] },
  { occ: "Retail Merchant", biz: ["Bismillah Electronics", "Madina Super Mart", "Royal Jewellers", "Hussain Hardware & Tiles"] },
  { occ: "Overseas Engineer", biz: ["Emirates Aviation Group", "Saudi Aramco Contractors", "Thames Infrastructure UK", "Gulf Energy Projects"] },
  { occ: "Agriculturist", biz: ["Chenab Farms & Orchards", "Multan Mango Estates", "Indus Dairy Collective"] },
  { occ: "Retired Officer", biz: [""] },
];

const EDUCATION_POOL = [
  { level: "MATRIC", detail: "BISE Matriculation (Science)" },
  { level: "INTERMEDIATE", detail: "FSc Pre-Engineering / FA" },
  { level: "DIPLOMA", detail: "DAE Mechanical / Electrical" },
  { level: "BACHELORS", detail: "BS Computer Science / BBA / BA" },
  { level: "BACHELORS", detail: "LLB / B.Com / BSc Civil Eng." },
  { level: "MASTERS", detail: "MBA / MS Management Sciences" },
  { level: "MASTERS", detail: "MA Economics / MSc Finance" },
  { level: "MPHIL_PHD", detail: "M.Phil Public Policy / PhD" },
  { level: "MIDDLE", detail: "Middle School Certificate" },
  { level: "PRIMARY", detail: "Primary Education" },
  { level: "RELIGIOUS", detail: "Shahadat-ul-Alamiya" },
];

const ABROAD_DESTINATIONS = [
  { country: "United Arab Emirates", city: "Dubai" },
  { country: "United Arab Emirates", city: "Abu Dhabi" },
  { country: "Saudi Arabia", city: "Riyadh" },
  { country: "Saudi Arabia", city: "Jeddah" },
  { country: "United Kingdom", city: "London" },
  { country: "United Kingdom", city: "Manchester" },
  { country: "United States", city: "Houston" },
  { country: "United States", city: "New York" },
  { country: "Canada", city: "Toronto" },
  { country: "Qatar", city: "Doha" },
  { country: "Germany", city: "Munich" },
  { country: "Australia", city: "Sydney" },
];

const DISABILITY_TYPES = [
  { type: "PHYSICAL_MOBILITY", note: "Requires ground-floor wheelchair ramp and priority polling lane." },
  { type: "VISUAL", note: "Requires Braille ballot stencil / verified companion assistance." },
  { type: "HEARING", note: "Sign-language visual guidance card assigned at presiding desk." },
  { type: "SPEECH", note: "Written verification card accepted at Booth Desk." },
];

const VENUE_PREFIXES = [
  "Govt. Model High School",
  "Public Degree College",
  "Community Civic Hall",
  "Union Council Complex",
  "Municipal Library Annex",
  "Girls Elementary School",
  "Polytechnic Institute",
  "Cantonment Public School",
  "Township Sports Pavilion",
];

const PRESIDING_OFFICERS = [
  "Prof. Rashid Mahmood",
  "Dr. Saima Farooq",
  "Muhammad Nadeem Akhtar",
  "Farzana Kausar",
  "Dr. Zubair Ahmad",
  "Tahira Parveen",
  "Asif Ali Shah",
  "Shabnam Gul",
  "Khalid Mehmood Raja",
  "Dr. Rehana Bibi",
  "Nasir Abbas",
  "Samreen Bukhari",
];

const MOBILE_PREFIXES = ["300", "301", "302", "312", "315", "321", "333", "334", "345"];

function deterministicRand(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function makeHash(input: string): string {
  return crypto.createHash("sha256").update(input).digest("hex");
}

export async function runSeed(): Promise<void> {
  console.log("Checking CivitasRoll Pakistan database seed state...");

  // 1. Seed Officer Accounts (idempotent by email)
  const adminHash = await bcrypt.hash("CivitasAdmin2026!", 10);
  const officerHash = await bcrypt.hash("CivitasOfficer2026!", 10);
  const auditorHash = await bcrypt.hash("CivitasAudit2026!", 10);

  const seedUsers = [
    {
      name: "Eleanor Vance",
      email: "admin@civitasroll.gov",
      passwordHash: adminHash,
      role: "CHIEF_ADMIN",
      department: "Election Commission Secretariat · NADRA Liaison",
      avatarUrl: "/images/officer-avatar.png",
      badgeCode: "CEC-001",
    },
    {
      name: "Tariq Mehmood",
      email: "officer@civitasroll.gov",
      passwordHash: officerHash,
      role: "DISTRICT_OFFICER",
      department: "Metropolitan Electoral Roll & Biometrics Unit",
      avatarUrl: "/images/voter-male-1.png",
      badgeCode: "DRO-204",
    },
    {
      name: "Ayesha Nair",
      email: "auditor@civitasroll.gov",
      passwordHash: auditorHash,
      role: "AUDITOR",
      department: "Independent Electoral Compliance Board",
      avatarUrl: "/images/voter-female-1.png",
      badgeCode: "AUD-089",
    },
  ];

  for (const u of seedUsers) {
    const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, u.email));
    if (existing.length === 0) {
      await db.insert(users).values(u);
    }
  }

  const [{ value: existingConstituencies }] = await db
    .select({ value: count() })
    .from(constituencies);

  if (existingConstituencies > 0) {
    console.log(
      `Database already seeded (${existingConstituencies} constituencies present). Skipping duplicate insert.`
    );
    return;
  }

  console.log("Seeding 12 Pakistan electoral constituencies...");
  const insertedConstituencies = await db
    .insert(constituencies)
    .values(
      CONSTITUENCY_SEEDS.map(({ cnicPrefix: _p, city: _c, sectors: _s, ...row }) => row)
    )
    .returning();

  const metaByCode = new Map(CONSTITUENCY_SEEDS.map((c) => [c.code, c]));

  // 2. Seed 36 Polling Stations (3 per constituency)
  console.log("Seeding 36 polling stations...");
  const rand = deterministicRand(20260419);
  const stationValues: Array<typeof pollingStations.$inferInsert> = [];

  insertedConstituencies.forEach((c, cIdx) => {
    const meta = metaByCode.get(c.code)!;
    const codeDigits = c.code.replace(/\D/g, "").padStart(3, "0");
    ["A", "B", "C"].forEach((suf, sIdx) => {
      const venue = VENUE_PREFIXES[(cIdx * 3 + sIdx) % VENUE_PREFIXES.length];
      const sector = meta.sectors[sIdx % meta.sectors.length];
      const officer = PRESIDING_OFFICERS[(cIdx + sIdx * 4) % PRESIDING_OFFICERS.length];
      const capChoices = [12, 14, 16, 18, 20];
      const status =
        cIdx === 6 && sIdx === 2
          ? "INSPECTION"
          : cIdx === 11 && sIdx === 2
          ? "MAINTENANCE"
          : cIdx === 3 && sIdx === 1
          ? "INSPECTION"
          : "READY";

      stationValues.push({
        constituencyId: c.id,
        stationCode: `PS-${codeDigits}-${suf}`,
        name: `${meta.city} ${venue} — Booth 0${sIdx + 1}`,
        wardNumber: `UC-${String((cIdx % 5) * 4 + sIdx + 1).padStart(2, "0")}`,
        address: `Plot ${12 + sIdx * 9}, Main Road, ${sector}, ${meta.city}`,
        presidingOfficer: officer,
        capacity: capChoices[(cIdx + sIdx) % capChoices.length],
        accessible: !(cIdx === 6 && sIdx === 2) && !(cIdx === 11 && sIdx === 2),
        evmUnits: sIdx === 0 ? 4 : 3,
        status,
      });
    });
  });

  const insertedStations = await db.insert(pollingStations).values(stationValues).returning();
  const stationsByConstituency = new Map<number, typeof insertedStations>();
  for (const st of insertedStations) {
    const arr = stationsByConstituency.get(st.constituencyId) ?? [];
    arr.push(st);
    stationsByConstituency.set(st.constituencyId, arr);
  }

  // 3. Seed 168 Comprehensive Pakistani Voters
  console.log("Seeding 168 Pakistan voters with CNIC, NADRA, biometrics, addresses & metadata...");
  const countsPerConstituency = [20, 15, 18, 12, 12, 15, 11, 17, 12, 15, 11, 10]; // sum = 168
  const voterValues: Array<typeof voters.$inferInsert> = [];
  let serialCounter = 100001;
  let cnicMidCounter = 4120501;

  const sharedAnomalyPhone1 = "+92-300-8451109";
  const sharedAnomalyPhone2 = "+92-321-4198820";

  insertedConstituencies.forEach((c, cIdx) => {
    const meta = metaByCode.get(c.code)!;
    const voterCount = countsPerConstituency[cIdx] ?? 12;
    const cStations = stationsByConstituency.get(c.id) ?? [];
    const codeDigits = c.code.replace(/\D/g, "").padStart(3, "0");

    for (let i = 0; i < voterCount; i++) {
      const rGender = rand();
      let gender: "MALE" | "FEMALE" | "NON_BINARY" = "MALE";
      let firstName = MALE_FIRST[Math.floor(rand() * MALE_FIRST.length)];
      if (rGender > 0.51 && rGender <= 0.97) {
        gender = "FEMALE";
        firstName = FEMALE_FIRST[Math.floor(rand() * FEMALE_FIRST.length)];
      } else if (rGender > 0.97) {
        gender = "NON_BINARY";
        firstName = NB_FIRST[Math.floor(rand() * NB_FIRST.length)];
      }

      const lastName = LAST_NAMES[Math.floor(rand() * LAST_NAMES.length)];
      const fatherFirst = MALE_FIRST[Math.floor(rand() * MALE_FIRST.length)];

      // Age brackets: 18-25, 26-40, 41-60, 61-86
      const rAge = rand();
      let age = 34;
      if (rAge < 0.19) age = 18 + Math.floor(rand() * 8);
      else if (rAge < 0.53) age = 26 + Math.floor(rand() * 15);
      else if (rAge < 0.81) age = 41 + Math.floor(rand() * 20);
      else age = 61 + Math.floor(rand() * 25);

      const birthYear = 2026 - age;
      const birthMonth = String(1 + Math.floor(rand() * 12)).padStart(2, "0");
      const birthDay = String(1 + Math.floor(rand() * 28)).padStart(2, "0");
      const dob = `${birthYear}-${birthMonth}-${birthDay}`;

      // Valid 13-digit Pakistan CNIC with gender parity last digit (odd=Male, even=Female)
      cnicMidCounter += 137 + Math.floor(rand() * 59);
      const midStr = String(cnicMidCounter).padStart(7, "0").slice(-7);
      const parityDigits = gender === "FEMALE" ? [2, 4, 6, 8] : [1, 3, 5, 7, 9];
      const checkDigit = parityDigits[(cIdx + i) % parityDigits.length];
      const cnicNumber = `${meta.cnicPrefix}-${midStr}-${checkDigit}`;

      // CNIC issue & expiry dates (5% expired for realism, age >= 65 can be lifetime)
      const isLifetime = age >= 65 && rand() < 0.65;
      const forceExpired = !isLifetime && (cIdx * 7 + i) % 21 === 9;
      const issueYear = forceExpired
        ? 2014 + Math.floor(rand() * 2)
        : Math.max(birthYear + 18, 2018 + Math.floor(rand() * 7));
      const safeIssueYear = Math.min(2025, issueYear);
      const cnicIssueDate = `${safeIssueYear}-${birthMonth}-${birthDay}`;
      const cnicExpiryDate = isLifetime
        ? "2099-12-31"
        : forceExpired
        ? `${safeIssueYear + 10}-${birthMonth}-${birthDay}`
        : `${Math.max(2027, safeIssueYear + 10)}-${birthMonth}-${birthDay}`;

      // FRC / CNIC family code
      const frcNum = `FRC-${meta.cnicPrefix.slice(0, 3)}-${String(10400 + cIdx * 80 + Math.floor(i / 2))}`;

      // Residency: ~18% Abroad across countries & cities
      const isAbroad = (cIdx === 0 && i === 1) || (cIdx === 2 && i === 2) || rand() < 0.17;
      const abroadDest = isAbroad
        ? ABROAD_DESTINATIONS[(cIdx * 3 + i) % ABROAD_DESTINATIONS.length]
        : null;

      // Disability (معذوری): ~11% special persons
      const hasDisability = (cIdx === 0 && i === 0) || (cIdx === 7 && i === 3) || rand() < 0.1;
      const disObj = hasDisability
        ? DISABILITY_TYPES[(cIdx + i) % DISABILITY_TYPES.length]
        : null;

      // Deceased (Died): ~5% realistic death records (around 8 voters)
      const isDeceased =
        age >= 58 && ((cIdx === 0 && i === 14) || (cIdx === 2 && i === 11) || (cIdx === 7 && i === 12) || rand() < 0.18);
      const dateOfDeath = isDeceased
        ? `2025-${String(1 + ((cIdx + i) % 11)).padStart(2, "0")}-${String(10 + (i % 16)).padStart(2, "0")}`
        : null;

      // Status calculation
      const rStatus = rand();
      let status = "VERIFIED";
      let previousConstituencyCode: string | null = null;
      let previousConstituencyName: string | null = null;
      let transferredAt: Date | null = null;
      let verificationNotes = "Verified via NADRA Verisys & Block-Level Enumerator visit.";

      if (isDeceased) {
        status = "DECEASED";
        verificationNotes = `Marked deceased per NADRA CRMS / Union Council Death Certificate.`;
      } else if (c.status === "SEALED") {
        status = rStatus < 0.88 ? "VERIFIED" : "TRANSFERRED";
      } else if (rStatus < 0.68) {
        status = "VERIFIED";
      } else if (rStatus < 0.82) {
        status = "PENDING";
        verificationNotes = "Awaiting Returning Officer final verification & field biometric slip.";
      } else if (rStatus < 0.91) {
        status = "TRANSFERRED";
        const prevC = CONSTITUENCY_SEEDS[(cIdx + 4) % CONSTITUENCY_SEEDS.length];
        previousConstituencyCode = prevC.code;
        previousConstituencyName = prevC.name;
        transferredAt = new Date(Date.now() - (15 + (i % 60)) * 86400000);
        verificationNotes = `Vote transferred from ${prevC.code} (${prevC.name}) to ${c.code} under ECP Form-21.`;
      } else if (rStatus < 0.96) {
        status = "FLAGGED";
        verificationNotes = "Flagged for duplicate contact number / address verification check.";
      } else {
        status = "INACTIVE";
        verificationNotes = "Temporarily inactive pending voter re-confirmation notice.";
      }

      // Voter Category
      let voterCategory = "GENERAL";
      if (hasDisability) voterCategory = "PWD";
      else if (isAbroad) voterCategory = "OVERSEAS";
      else if (age <= 21) voterCategory = "FIRST_TIME";
      else if (age >= 65) voterCategory = "SENIOR";
      else if (rand() < 0.08) voterCategory = "SERVICE";

      // NADRA Verification status
      let nadraStatus = "VERIFIED";
      let nadraVerified = true;
      let nadraTrackingId: string | null = `NADRA-VRS-2026-${makeHash(cnicNumber).slice(0, 8).toUpperCase()}`;
      let nadraVerifiedAt: Date | null = new Date(Date.now() - (5 + (i % 90)) * 86400000);
      let nadraRemarks = `Verified against NADRA Pakistan Verisys (${c.stateOrRegion}).`;

      if (forceExpired) {
        nadraStatus = "EXPIRED";
        nadraVerified = false;
        nadraRemarks = `CNIC expired on ${cnicExpiryDate}. Renewal required at NADRA Mega Center.`;
      } else if (status === "PENDING" && rand() < 0.65) {
        nadraStatus = "UNVERIFIED";
        nadraVerified = false;
        nadraTrackingId = null;
        nadraVerifiedAt = null;
        nadraRemarks = "Not yet submitted to NADRA Verisys gateway.";
      } else if (status === "FLAGGED" && rand() < 0.45) {
        nadraStatus = "PENDING";
        nadraVerified = false;
        nadraRemarks = "Manual NADRA supervisory clearance pending.";
      }

      // Face & Thumb Biometrics
      const bioVerified = status === "VERIFIED" || (nadraVerified && rand() < 0.72);
      const faceBiometricStatus = bioVerified
        ? "VERIFIED"
        : rand() < 0.4
        ? "ENROLLED"
        : "NOT_ENROLLED";
      const faceMatchScore =
        faceBiometricStatus === "VERIFIED"
          ? (95.4 + rand() * 4.3).toFixed(2)
          : faceBiometricStatus === "ENROLLED"
          ? (88.0 + rand() * 5.0).toFixed(2)
          : null;
      const thumbBiometricStatus =
        bioVerified && rand() < 0.88
          ? "VERIFIED"
          : rand() < 0.35
          ? "ENROLLED"
          : "NOT_ENROLLED";
      const thumbMatchScore =
        thumbBiometricStatus === "VERIFIED"
          ? (94.8 + rand() * 4.9).toFixed(2)
          : thumbBiometricStatus === "ENROLLED"
          ? (87.5 + rand() * 5.0).toFixed(2)
          : null;

      // Structured Street #, House #, Permanent & Current Addresses
      const sector = meta.sectors[i % meta.sectors.length];
      const houseNum = `${1 + ((i * 11 + cIdx * 5) % 420)}${i % 4 === 0 ? "-A" : i % 7 === 0 ? "-B" : ""}`;
      const streetNum = `St-${1 + ((i * 3 + cIdx) % 68)}`;
      const permAddress = `House # ${houseNum}, Street # ${streetNum}, ${sector}, ${meta.city}, ${c.stateOrRegion}`;

      const diffCurrent = isAbroad || rand() < 0.32;
      const curHouse = diffCurrent ? `${14 + ((i * 7) % 190)}` : houseNum;
      const curStreet = diffCurrent ? `St-${2 + ((i * 5) % 42)}` : streetNum;
      const curSector = meta.sectors[(i + 1) % meta.sectors.length];
      const currentAddress = isAbroad && abroadDest
        ? `Apt ${102 + (i % 40)}, Flat/Villa ${curHouse}, ${abroadDest.city}, ${abroadDest.country} (PK Base: ${sector}, ${meta.city})`
        : diffCurrent
        ? `House # ${curHouse}, Street # ${curStreet}, ${curSector}, ${meta.city}, ${c.stateOrRegion}`
        : permAddress;

      // Education, Occupation, Business Name, NTN
      const edu = EDUCATION_POOL[(cIdx * 2 + i) % EDUCATION_POOL.length];
      const occObj = isAbroad
        ? OCCUPATIONS[9]
        : age >= 65
        ? OCCUPATIONS[11]
        : gender === "FEMALE" && rand() < 0.25
        ? OCCUPATIONS[7]
        : OCCUPATIONS[(cIdx + i * 3) % OCCUPATIONS.length];
      const bizList = occObj.biz;
      const businessName = bizList[(cIdx + i) % bizList.length] || null;
      const hasNtn = Boolean(businessName) || rand() < 0.48;
      const ntnNumber = hasNtn
        ? `${String(2100400 + serialCounter * 19 + i * 7).slice(0, 7)}-${(i + cIdx) % 9}`
        : null;

      // Member From Date (1 to 14 years ago, not before 18th birthday)
      const earliestMemberYear = Math.max(2011, birthYear + 18);
      const memberYear = Math.min(
        2026,
        earliestMemberYear + Math.floor(rand() * Math.max(1, 2026 - earliestMemberYear))
      );
      const memberFromDate = `${memberYear}-${String(1 + ((i + 3) % 12)).padStart(2, "0")}-${String(1 + ((i * 3) % 27)).padStart(2, "0")}`;

      // Family & Voter member counts (consistent with relational child records we'll insert)
      const familyMembersCount = 2 + Math.floor(rand() * 7); // 2 to 8
      const voterMembersCount = Math.max(1, Math.min(familyMembersCount, 1 + Math.floor(rand() * familyMembersCount)));

      // Mobile number (+92-3XX-XXXXXXX)
      const mPrefix = MOBILE_PREFIXES[(cIdx + i) % MOBILE_PREFIXES.length];
      let phone = `+92-${mPrefix}-${String(1000000 + ((serialCounter * 733 + i * 97) % 8999999))}`;
      if ((cIdx === 0 && i === 4) || (cIdx === 2 && i === 3)) {
        phone = sharedAnomalyPhone1;
        if (!isDeceased) {
          status = "FLAGGED";
          verificationNotes = "Duplicate mobile number detected across NA-48 and NA-128 — review required.";
        }
      }
      if ((cIdx === 5 && i === 2) || (cIdx === 7 && i === 1)) {
        phone = sharedAnomalyPhone2;
      }

      // Assign realistic generated studio portraits to top showcased & sampled voters
      let photoUrl: string | null = null;
      if (i < 6 || (cIdx === 0 && i < 12)) {
        if (gender === "FEMALE") {
          photoUrl = age >= 46 ? "/images/voter-female-2.png" : "/images/voter-female-1.png";
        } else {
          photoUrl = age >= 48 ? "/images/voter-male-2.png" : "/images/voter-male-1.png";
        }
      }

      const station = cStations[i % cStations.length];
      const postalBase =
        c.stateOrRegion === "Islamabad ICT"
          ? 44000
          : c.stateOrRegion === "Sindh"
          ? 75000
          : c.stateOrRegion === "Khyber Pakhtunkhwa"
          ? 25000
          : c.stateOrRegion === "Balochistan"
          ? 87300
          : 54000;
      const postalCode = String(postalBase + cIdx * 10 + (i % 90));
      const daysAgo = Math.floor(rand() * 140);
      const createdDate = new Date(Date.now() - daysAgo * 86400 * 1000);
      const emailSlug = `${firstName}.${lastName}.${serialCounter}`
        .toLowerCase()
        .replace(/[^a-z0-9.]/g, "");

      // Guarantee first voter is rich flagship demo profile
      const isFlagship = cIdx === 0 && i === 0;

      voterValues.push({
        epicNumber: `ECP-${codeDigits}-${serialCounter}`,
        cnicNumber: isFlagship ? "61101-4829104-1" : cnicNumber,
        cnicIssueDate: isFlagship ? "2020-03-14" : cnicIssueDate,
        cnicExpiryDate: isFlagship ? "2030-03-14" : cnicExpiryDate,
        cnicIsLifetime: isFlagship ? false : isLifetime,
        cnicFamilyNumber: isFlagship ? "FRC-611-10400" : frcNum,
        nadraVerified: isFlagship ? true : nadraVerified,
        nadraStatus: isFlagship ? "VERIFIED" : nadraStatus,
        nadraTrackingId: isFlagship ? "NADRA-VRS-2026-9A84F2C1" : nadraTrackingId,
        nadraVerifiedAt: isFlagship ? new Date(Date.now() - 3 * 86400000) : nadraVerifiedAt,
        nadraRemarks: isFlagship
          ? "Verified via NADRA Pakistan Verisys (Islamabad ICT). FRC family tree synced."
          : nadraRemarks,
        photoUrl: isFlagship ? "/images/voter-male-1.png" : photoUrl,
        faceBiometricStatus: isFlagship ? "VERIFIED" : faceBiometricStatus,
        faceMatchScore: isFlagship ? "98.70" : faceMatchScore,
        faceTemplateHash:
          faceBiometricStatus !== "NOT_ENROLLED" || isFlagship
            ? makeHash(`FACE|${cnicNumber}`)
            : null,
        faceCaptureUrl: isFlagship ? "/images/voter-male-1.png" : photoUrl,
        thumbBiometricStatus: isFlagship ? "VERIFIED" : thumbBiometricStatus,
        thumbMatchScore: isFlagship ? "97.90" : thumbMatchScore,
        thumbFingerType: "RIGHT_THUMB",
        thumbTemplateHash:
          thumbBiometricStatus !== "NOT_ENROLLED" || isFlagship
            ? makeHash(`THUMB|${cnicNumber}`)
            : null,
        biometricVerifiedAt:
          bioVerified || isFlagship ? new Date(Date.now() - 4 * 86400000) : null,
        fullName: isFlagship ? "Muhammad Usman Qureshi" : `${firstName} ${lastName}`,
        guardianName: isFlagship ? "Tariq Mahmood Qureshi" : `${fatherFirst} ${lastName}`,
        dateOfBirth: isFlagship ? "1989-07-18" : dob,
        age: isFlagship ? 36 : age,
        gender: isFlagship ? "MALE" : gender,
        phone: isFlagship ? "+92-300-5182940" : phone,
        email: isFlagship ? "usman.qureshi@civitasmail.pk" : `${emailSlug}@civitasmail.pk`,
        houseNumber: isFlagship ? "14-B" : houseNum,
        streetNumber: isFlagship ? "St-22" : streetNum,
        sectorOrBlock: isFlagship ? "Sector F-7/2" : sector,
        permanentAddress: isFlagship
          ? "House # 14-B, Street # St-22, Sector F-7/2, Islamabad, Islamabad ICT"
          : permAddress,
        currentHouseNumber: isFlagship ? "14-B" : curHouse,
        currentStreetNumber: isFlagship ? "St-22" : curStreet,
        currentAddress: isFlagship
          ? "House # 14-B, Street # St-22, Sector F-7/2, Islamabad, Islamabad ICT"
          : currentAddress,
        address: isFlagship
          ? "H# 14-B, St-22, Sector F-7/2, Islamabad"
          : `H# ${curHouse}, ${curStreet}, ${sector}, ${meta.city}`,
        postalCode: isFlagship ? "44000" : postalCode,
        householdCode: `HH-${1000 + cIdx * 50 + Math.floor(i / 2)}`,
        nationalIdLast4: isFlagship
          ? "1041"
          : `${midStr.slice(-3)}${checkDigit}`,
        ntnNumber: isFlagship ? "4189204-7" : ntnNumber,
        isTaxFiler: isFlagship ? true : Boolean(ntnNumber && rand() < 0.78),
        educationLevel: isFlagship ? "MASTERS" : edu.level,
        educationDetail: isFlagship ? "MBA Finance — NUST Business School" : edu.detail,
        occupation: isFlagship ? "Business Owner" : occObj.occ,
        businessName: isFlagship ? "Margalla Builders & Exports Pvt Ltd" : businessName,
        memberFromDate: isFlagship ? "2018-04-12" : memberFromDate,
        familyMembersCount: isFlagship ? 5 : familyMembersCount,
        voterMembersCount: isFlagship ? 3 : voterMembersCount,
        hasDisability: isFlagship ? false : hasDisability,
        disabilityType: isFlagship ? "NONE" : disObj?.type ?? "NONE",
        disabilityCertificateNo:
          !isFlagship && hasDisability
            ? `NADRA-PWD-${2020 + (i % 5)}-${String(4100 + serialCounter % 900)}`
            : null,
        disabilityNotes: !isFlagship && disObj ? disObj.note : null,
        residencyStatus: isFlagship ? "IN_PAKISTAN" : isAbroad ? "ABROAD" : "IN_PAKISTAN",
        abroadCountry: isFlagship ? null : abroadDest?.country ?? null,
        abroadCity: isFlagship ? null : abroadDest?.city ?? null,
        isDeceased: isFlagship ? false : isDeceased,
        dateOfDeath: isFlagship ? null : dateOfDeath,
        deathCertificateNo:
          !isFlagship && isDeceased
            ? `CRMS-DC-2025-${String(70000 + serialCounter % 9999)}`
            : null,
        constituencyId: c.id,
        pollingStationId: station?.id ?? null,
        previousConstituencyCode: isFlagship ? null : previousConstituencyCode,
        previousConstituencyName: isFlagship ? null : previousConstituencyName,
        transferredAt: isFlagship ? null : transferredAt,
        status: isFlagship ? "VERIFIED" : status,
        voterCategory: isFlagship ? "GENERAL" : voterCategory,
        partNumber: `Block-${String(1 + (i % cStations.length)).padStart(2, "0")}`,
        serialNumber: i + 1,
        verificationNotes: isFlagship
          ? "Complete biometric (Face + Right Thumb) & NADRA Verisys clearance completed."
          : verificationNotes,
        votedLastCycle: isFlagship ? true : !isDeceased && age >= 22 && rand() < 0.65,
        createdAt: createdDate,
        updatedAt: createdDate,
      });

      serialCounter++;
    }
  });

  const insertedVoters = await db.insert(voters).values(voterValues).returning();

  // 4. Seed Relational CNIC Family Members (FRC Tree) for flagship + first 60 voters
  console.log("Seeding NADRA FRC CNIC family member records...");
  const familyRows: Array<typeof voterFamilyMembers.$inferInsert> = [];

  // Rich 4-member family for flagship voter (Muhammad Usman Qureshi -> total 5 including self, 3 voters)
  const flagship = insertedVoters[0];
  if (flagship) {
    familyRows.push(
      {
        voterId: flagship.id,
        frcNumber: flagship.cnicFamilyNumber,
        fullName: "Ayesha Usman Qureshi",
        cnicNumber: "61101-4829105-2",
        relation: "SPOUSE",
        dateOfBirth: "1992-09-21",
        age: 33,
        gender: "FEMALE",
        isVoter: true,
        isDeceased: false,
        hasDisability: false,
        residencyStatus: "IN_PAKISTAN",
        mobileNumber: "+92-300-5182941",
      },
      {
        voterId: flagship.id,
        frcNumber: flagship.cnicFamilyNumber,
        fullName: "Tariq Mahmood Qureshi",
        cnicNumber: "61101-2189401-1",
        relation: "FATHER",
        dateOfBirth: "1960-02-11",
        age: 66,
        gender: "MALE",
        isVoter: true,
        isDeceased: false,
        hasDisability: true,
        residencyStatus: "IN_PAKISTAN",
        mobileNumber: "+92-333-5110029",
      },
      {
        voterId: flagship.id,
        frcNumber: flagship.cnicFamilyNumber,
        fullName: "Hamza Usman Qureshi",
        cnicNumber: "61101-9941201-3",
        relation: "SON",
        dateOfBirth: "2014-05-08",
        age: 11,
        gender: "MALE",
        isVoter: false,
        isDeceased: false,
        hasDisability: false,
        residencyStatus: "IN_PAKISTAN",
      },
      {
        voterId: flagship.id,
        frcNumber: flagship.cnicFamilyNumber,
        fullName: "Zainab Usman Qureshi",
        cnicNumber: "61101-9941202-4",
        relation: "DAUGHTER",
        dateOfBirth: "2017-11-19",
        age: 8,
        gender: "FEMALE",
        isVoter: false,
        isDeceased: false,
        hasDisability: false,
        residencyStatus: "IN_PAKISTAN",
      }
    );
  }

  // Generate realistic FRC family members for the remaining voters (2-4 per voter for first 70 voters, 1-2 for others)
  insertedVoters.slice(1).forEach((v, idx) => {
    const prefix = v.cnicNumber.slice(0, 5);
    const surname = v.fullName.split(" ").slice(-1)[0] || "Khan";
    const countToCreate = idx < 50 ? Math.min(4, Math.max(2, v.familyMembersCount - 1)) : 1;
    let remainingVoters = Math.max(0, v.voterMembersCount - 1);

    const templates: Array<{
      relation: string;
      gender: "MALE" | "FEMALE";
      ageOffset: number;
    }> = [
      { relation: "SPOUSE", gender: v.gender === "FEMALE" ? "MALE" : "FEMALE", ageOffset: v.gender === "FEMALE" ? 3 : -3 },
      { relation: "FATHER", gender: "MALE", ageOffset: 28 },
      { relation: "SON", gender: "MALE", ageOffset: -22 },
      { relation: "DAUGHTER", gender: "FEMALE", ageOffset: -25 },
    ];

    for (let m = 0; m < countToCreate; m++) {
      const tpl = templates[m % templates.length];
      const memberAge = Math.max(4, Math.min(88, v.age + tpl.ageOffset));
      const mFirst =
        tpl.gender === "FEMALE"
          ? FEMALE_FIRST[(idx * 3 + m * 5) % FEMALE_FIRST.length]
          : MALE_FIRST[(idx * 5 + m * 3) % MALE_FIRST.length];
      const isVoter = memberAge >= 18 && remainingVoters > 0;
      if (isVoter) remainingVoters--;
      const mid = String(7100000 + idx * 173 + m * 19).slice(-7);
      const digit = tpl.gender === "FEMALE" ? 2 + ((idx + m) % 4) * 2 : 1 + ((idx + m) % 4) * 2;
      const mYear = 2026 - memberAge;
      const abroadMember = m === 2 && memberAge >= 22 && idx % 9 === 0;

      familyRows.push({
        voterId: v.id,
        frcNumber: v.cnicFamilyNumber,
        fullName: `${mFirst} ${surname}`,
        cnicNumber: `${prefix}-${mid}-${digit}`,
        relation: tpl.relation,
        dateOfBirth: `${mYear}-0${1 + ((idx + m) % 8)}-${10 + ((idx + m) % 16)}`,
        age: memberAge,
        gender: tpl.gender,
        isVoter,
        isDeceased: tpl.relation === "FATHER" && memberAge >= 78,
        hasDisability: m === 1 && idx % 17 === 0,
        residencyStatus: abroadMember ? "ABROAD" : "IN_PAKISTAN",
        abroadLocation: abroadMember ? "Dubai, UAE" : null,
        mobileNumber:
          memberAge >= 18
            ? `+92-3${10 + ((idx + m) % 35)}-${String(2100000 + idx * 991 + m * 37).slice(-7)}`
            : null,
      });
    }
  });

  await db.insert(voterFamilyMembers).values(familyRows);

  // 5. Seed 8 Inter-Constituency Transfer Petitions (ECP Form-21)
  console.log("Seeding 8 constituency transfer petitions...");
  const transferPairs = [
    { vIdx: 2, toIdx: 2, status: "PENDING", reason: "Permanent residence relocated from Islamabad to Gulberg III, Lahore.", doc: "ECP-F21-2026-881" },
    { vIdx: 21, toIdx: 0, status: "PENDING", reason: "Federal civil service transfer; purchased House # 42, Sector F-8/3.", doc: "ECP-F21-2026-442" },
    { vIdx: 41, toIdx: 7, status: "PENDING", reason: "Corporate headquarters assignment to Clifton Block 4, Karachi.", doc: "ECP-F21-2026-119" },
    { vIdx: 68, toIdx: 9, status: "PENDING", reason: "Family relocation to Hayatabad Phase 3, Peshawar; NADRA address updated.", doc: "ECP-F21-2026-904" },
    { vIdx: 93, toIdx: 5, status: "PENDING", reason: "Business expansion into Faisalabad textile zone; utility bill attached.", doc: "ECP-F21-2026-312" },
    { vIdx: 15, toIdx: 2, status: "APPROVED", reason: "Verified NADRA Smart CNIC address update to Model Town, Lahore.", doc: "ECP-F21-2026-077" },
    { vIdx: 54, toIdx: 1, status: "APPROVED", reason: "Spousal Nikkah-nama & permanent address shift validated by DRO.", doc: "ECP-F21-2026-205" },
    { vIdx: 112, toIdx: 0, status: "REJECTED", reason: "CNIC permanent & temporary addresses both still registered in Karachi.", doc: "ECP-F21-2026-518" },
  ];

  const transferRows: Array<typeof transferRequests.$inferInsert> = transferPairs.map((t, idx) => {
    const voter = insertedVoters[t.vIdx];
    const targetC = insertedConstituencies[t.toIdx];
    const targetStations = stationsByConstituency.get(targetC.id) ?? [];
    const createdAt = new Date(Date.now() - (18 - idx * 2) * 86400 * 1000);
    return {
      referenceCode: `TRF-2026-${String(1041 + idx)}`,
      voterId: voter.id,
      fromConstituencyId: voter.constituencyId,
      toConstituencyId: targetC.id,
      toPollingStationId: targetStations[0]?.id ?? null,
      reason: t.reason,
      proofDocumentRef: t.doc,
      status: t.status,
      requestedBy: idx % 2 === 0 ? "Tariq Mehmood (DRO)" : "Citizen Pak-ID Portal (Form-21)",
      reviewedBy: t.status === "PENDING" ? null : "Eleanor Vance",
      reviewNotes:
        t.status === "APPROVED"
          ? "NADRA Verisys updated address confirmed. Vote transferred atomically."
          : t.status === "REJECTED"
          ? "Update address on NADRA Smart CNIC before re-filing Form-21."
          : null,
      createdAt,
      reviewedAt: t.status === "PENDING" ? null : new Date(createdAt.getTime() + 36 * 3600 * 1000),
    };
  });

  await db.insert(transferRequests).values(transferRows);

  // 6. Seed 14 Immutable Chained SHA-256 Audit Logs
  console.log("Seeding cryptographic audit ledger...");
  const auditSeeds = [
    { actor: "Eleanor Vance", role: "CHIEF_ADMIN", action: "SEAL_ROLL", type: "CONSTITUENCY", id: "PS-110", summary: "Finalized and sealed Karachi Provincial South-V (PS-110) electoral roll for 2026-R4." },
    { actor: "Tariq Mehmood", role: "DISTRICT_OFFICER", action: "NADRA_VERIFY", type: "VOTER", id: "61101-4829104-1", summary: "Verified CNIC 61101-4829104-1 (Muhammad Usman Qureshi) via NADRA Verisys gateway." },
    { actor: "Tariq Mehmood", role: "DISTRICT_OFFICER", action: "BIOMETRIC_VERIFY", type: "VOTER", id: "61101-4829104-1", summary: "Face (98.7%) & Right Thumb (97.9%) biometric templates enrolled and hashed." },
    { actor: "Eleanor Vance", role: "CHIEF_ADMIN", action: "TRANSFER_APPROVED", type: "TRANSFER", id: "TRF-2026-1046", summary: "Approved inter-constituency Form-21 vote transfer into NA-128 Lahore." },
    { actor: "Tariq Mehmood", role: "DISTRICT_OFFICER", action: "FLAG_VOTER", type: "VOTER", id: "ECP-048-100005", summary: "Flagged duplicate mobile +92-300-8451109 detected across NA-48 and NA-128." },
    { actor: "Ayesha Nair", role: "AUDITOR", action: "CSV_EXPORT", type: "REPORT", id: "ROLL-2026-Q1", summary: "Exported Islamabad ICT & Punjab electoral compliance sample roll." },
    { actor: "Eleanor Vance", role: "CHIEF_ADMIN", action: "UPDATE_CONSTITUENCY", type: "CONSTITUENCY", id: "NA-148", summary: "Placed Multan-I (NA-148) under digital census delimitation boundary review." },
    { actor: "Tariq Mehmood", role: "DISTRICT_OFFICER", action: "MARK_DECEASED", type: "VOTER", id: "ECP-048-100015", summary: "Updated vital status to DECEASED against NADRA CRMS Death Certificate." },
    { actor: "Tariq Mehmood", role: "DISTRICT_OFFICER", action: "CREATE_STATION", type: "POLLING_STATION", id: "PS-241-C", summary: "Provisioned wheelchair-accessible booth with معذوری priority ramp in NA-241." },
    { actor: "Eleanor Vance", role: "CHIEF_ADMIN", action: "TRANSFER_REJECTED", type: "TRANSFER", id: "TRF-2026-1048", summary: "Rejected transfer TRF-2026-1048 pending NADRA Smart CNIC address update." },
    { actor: "Tariq Mehmood", role: "DISTRICT_OFFICER", action: "CSV_IMPORT", type: "VOTER", id: "IMP-2026-08", summary: "Batch imported 22 verified overseas Pakistani voters with country & city data." },
    { actor: "Eleanor Vance", role: "CHIEF_ADMIN", action: "TRANSFER_APPROVED", type: "TRANSFER", id: "TRF-2026-1047", summary: "Approved spousal vote relocation TRF-2026-1047 to NA-56 Rawalpindi." },
    { actor: "Ayesha Nair", role: "AUDITOR", action: "LOGIN", type: "SESSION", id: "AUD-089", summary: "Authenticated read-only compliance inspection session." },
    { actor: "Tariq Mehmood", role: "DISTRICT_OFFICER", action: "TRANSFER_REQUEST", type: "TRANSFER", id: "TRF-2026-1041", summary: "Logged Form-21 vote transfer petition TRF-2026-1041 for DRO review." },
  ];

  let prevHash = "00000000000000000000000000000000";
  const logRows: Array<typeof auditLogs.$inferInsert> = auditSeeds.map((item, idx) => {
    const ts = new Date(Date.now() - (auditSeeds.length - idx) * 8 * 3600 * 1000);
    const hash = makeHash(`${prevHash}|${ts.toISOString()}|${item.action}|${item.id}|${item.summary}`);
    prevHash = hash;
    return {
      eventHash: hash,
      actorName: item.actor,
      actorRole: item.role,
      action: item.action,
      entityType: item.type,
      entityId: item.id,
      summary: item.summary,
      metadata: { revisionCycle: "2026-R4", jurisdiction: "Pakistan ECP", verifiedChain: true },
      createdAt: ts,
    };
  });

  await db.insert(auditLogs).values(logRows);
  console.log(`Seed complete: 12 constituencies, 36 stations, ${insertedVoters.length} voters, ${familyRows.length} FRC family members!`);
}

const isDirectRun =
  typeof process !== "undefined" &&
  process.argv[1] &&
  (process.argv[1].endsWith("seed.ts") || process.argv[1].endsWith("seed.js"));

if (isDirectRun) {
  runSeed()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("Seed error:", err);
      process.exit(1);
    });
}
