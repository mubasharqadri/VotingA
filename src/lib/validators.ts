import { z } from "zod";
import { formatCnicInput } from "./format";

export const constituencyCreateSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3, "Code must be at least 3 characters")
    .max(32)
    .regex(/^[A-Z0-9-]+$/i, "Use letters, numbers, and hyphens only")
    .transform((v) => v.toUpperCase()),
  name: z.string().trim().min(3, "Constituency name is required").max(160),
  stateOrRegion: z.string().trim().min(2, "Province / Region is required").max(120),
  tier: z.enum(["PARLIAMENTARY", "ASSEMBLY", "MUNICIPAL"]).default("PARLIAMENTARY"),
  reservationType: z
    .enum(["GENERAL", "RESERVED_A", "RESERVED_B", "WOMEN_QUOTA"])
    .default("GENERAL"),
  returningOfficer: z.string().trim().min(2, "Returning officer name is required").max(160),
  officerContact: z.string().trim().min(4, "Officer contact is required").max(120),
  targetPopulation: z.coerce.number().int().min(1).max(5000000).default(25),
  pollingWardsCount: z.coerce.number().int().min(1).max(500).default(12),
  historicalTurnoutPct: z.coerce.number().min(0).max(100).default(68.5),
  areaSqKm: z.coerce.number().min(0.5).max(500000).default(120),
  status: z.enum(["ACTIVE", "DELIMITATION_REVIEW", "SEALED"]).default("ACTIVE"),
  mapCol: z.coerce.number().int().min(0).max(10).optional().default(0),
  mapRow: z.coerce.number().int().min(0).max(10).optional().default(0),
  description: z.string().trim().max(1000).optional().nullable(),
});

export const constituencyUpdateSchema = constituencyCreateSchema.partial();

export const pollingStationCreateSchema = z.object({
  constituencyId: z.coerce.number().int().positive("Select a constituency"),
  stationCode: z
    .string()
    .trim()
    .min(3)
    .max(32)
    .transform((v) => v.toUpperCase()),
  name: z.string().trim().min(3, "Station name is required").max(180),
  wardNumber: z.string().trim().min(1, "Ward number is required").max(32),
  address: z.string().trim().min(4, "Address is required").max(500),
  presidingOfficer: z.string().trim().min(2, "Presiding officer is required").max(140),
  capacity: z.coerce.number().int().min(10).max(20000).default(20),
  accessible: z.boolean().default(true),
  evmUnits: z.coerce.number().int().min(1).max(30).default(3),
  status: z.enum(["READY", "INSPECTION", "MAINTENANCE"]).default("READY"),
});

export const pollingStationUpdateSchema = pollingStationCreateSchema.partial();

const cnicField = z
  .string()
  .trim()
  .transform((v) => formatCnicInput(v))
  .refine((v) => /^[1-8]\d{4}-\d{7}-\d$/.test(v), {
    message: "CNIC must be a valid 13-digit Pakistan CNIC (XXXXX-XXXXXXX-X)",
  });

const optionalDateField = z
  .string()
  .trim()
  .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), {
    message: "Use YYYY-MM-DD date format",
  })
  .optional()
  .nullable();

const emailRequiredField = z
  .string()
  .trim()
  .pipe(z.email({ error: "Enter a valid official email" }));

const emailOptionalField = z
  .union([
    z.literal(""),
    z.string().trim().pipe(z.email({ error: "Invalid email address" })),
  ])
  .optional()
  .nullable();

export const voterCreateSchema = z
  .object({
    epicNumber: z
      .string()
      .trim()
      .min(4, "Vote Serial / EPIC ID must be at least 4 characters")
      .max(32)
      .transform((v) => v.toUpperCase()),
    cnicNumber: cnicField,
    cnicIssueDate: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "CNIC issue date must be YYYY-MM-DD"),
    cnicExpiryDate: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "CNIC expiry date must be YYYY-MM-DD"),
    cnicIsLifetime: z.boolean().default(false),
    cnicFamilyNumber: z.string().trim().min(3).max(32).default("FRC-100001"),
    nadraVerified: z.boolean().optional().default(false),
    nadraStatus: z
      .enum(["VERIFIED", "PENDING", "EXPIRED", "MISMATCH", "UNVERIFIED"])
      .optional()
      .default("UNVERIFIED"),
    nadraTrackingId: z.string().trim().max(64).optional().nullable(),
    nadraRemarks: z.string().trim().max(500).optional().nullable(),

    photoUrl: z
      .string()
      .max(2_500_000, "Portrait photo exceeds 1.8 MB limit")
      .optional()
      .nullable(),

    fullName: z.string().trim().min(2, "Full legal name is required").max(180),
    guardianName: z.string().trim().min(2, "Father / Husband / Guardian name is required").max(180),
    dateOfBirth: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format"),
    gender: z.enum(["FEMALE", "MALE", "NON_BINARY"]),
    phone: z.string().trim().min(7, "Mobile number is required").max(40),
    email: emailOptionalField,

    // Structured Street # / House # & Permanent vs Current Address
    houseNumber: z.string().trim().min(1, "House # is required").max(40),
    streetNumber: z.string().trim().min(1, "Street # is required").max(40),
    sectorOrBlock: z.string().trim().max(80).optional().nullable(),
    permanentAddress: z.string().trim().min(4, "Permanent address is required").max(600),
    currentHouseNumber: z.string().trim().max(40).optional().nullable(),
    currentStreetNumber: z.string().trim().max(40).optional().nullable(),
    currentAddress: z.string().trim().min(4, "Current address is required").max(600),
    address: z.string().trim().max(600).optional(),
    postalCode: z.string().trim().min(3, "Postal code is required").max(24).default("44000"),
    householdCode: z.string().trim().min(2).max(32).default("HH-1001"),
    nationalIdLast4: z.string().trim().max(8).optional(),

    // Tax, Education, Business
    ntnNumber: z.string().trim().max(32).optional().nullable(),
    isTaxFiler: z.boolean().default(false),
    educationLevel: z
      .enum([
        "UNFORMAL",
        "PRIMARY",
        "MIDDLE",
        "MATRIC",
        "INTERMEDIATE",
        "DIPLOMA",
        "BACHELORS",
        "MASTERS",
        "MPHIL_PHD",
        "RELIGIOUS",
      ])
      .default("BACHELORS"),
    educationDetail: z.string().trim().max(160).optional().nullable(),
    occupation: z.string().trim().max(120).optional().nullable(),
    businessName: z.string().trim().max(180).optional().nullable(),

    // Membership & Family Counts
    memberFromDate: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Member from date must be YYYY-MM-DD")
      .default("2022-01-01"),
    familyMembersCount: z.coerce.number().int().min(1).max(60).default(1),
    voterMembersCount: z.coerce.number().int().min(0).max(60).default(1),

    // معذوری (Disability)
    hasDisability: z.boolean().default(false),
    disabilityType: z
      .enum([
        "NONE",
        "PHYSICAL_MOBILITY",
        "VISUAL",
        "HEARING",
        "SPEECH",
        "INTELLECTUAL",
        "MULTIPLE",
      ])
      .default("NONE"),
    disabilityCertificateNo: z.string().trim().max(64).optional().nullable(),
    disabilityNotes: z.string().trim().max(500).optional().nullable(),

    // Residency (Pakistan vs Abroad)
    residencyStatus: z.enum(["IN_PAKISTAN", "ABROAD"]).default("IN_PAKISTAN"),
    abroadCountry: z.string().trim().max(100).optional().nullable(),
    abroadCity: z.string().trim().max(100).optional().nullable(),

    // Deceased / Died
    isDeceased: z.boolean().default(false),
    dateOfDeath: optionalDateField,
    deathCertificateNo: z.string().trim().max(64).optional().nullable(),

    // Constituency & Polling Booth
    constituencyId: z.coerce.number().int().positive("Select a constituency"),
    pollingStationId: z.coerce.number().int().positive().optional().nullable(),
    previousConstituencyCode: z.string().trim().max(32).optional().nullable(),
    previousConstituencyName: z.string().trim().max(160).optional().nullable(),

    status: z
      .enum(["VERIFIED", "PENDING", "TRANSFERRED", "FLAGGED", "DECEASED", "INACTIVE"])
      .default("PENDING"),
    voterCategory: z
      .enum(["GENERAL", "FIRST_TIME", "SENIOR", "PWD", "SERVICE", "OVERSEAS"])
      .default("GENERAL"),
    partNumber: z.string().trim().max(24).default("P-01"),
    serialNumber: z.coerce.number().int().min(1).max(99999).default(1),
    verificationNotes: z.string().trim().max(1000).optional().nullable(),
    votedLastCycle: z.boolean().default(false),
  })
  .superRefine((data, ctx) => {
    if (data.voterMembersCount > data.familyMembersCount) {
      ctx.addIssue({
        code: "custom",
        path: ["voterMembersCount"],
        message: "Voter members count cannot exceed total family members count.",
      });
    }
    if (data.residencyStatus === "ABROAD" && (!data.abroadCountry || !data.abroadCountry.trim())) {
      ctx.addIssue({
        code: "custom",
        path: ["abroadCountry"],
        message: "Select the country when voter is currently living abroad.",
      });
    }
    if (data.residencyStatus === "ABROAD" && (!data.abroadCity || !data.abroadCity.trim())) {
      ctx.addIssue({
        code: "custom",
        path: ["abroadCity"],
        message: "Enter the city when voter is currently living abroad.",
      });
    }
  });

export const voterUpdateSchema = z.object({
  epicNumber: z
    .string()
    .trim()
    .min(4)
    .max(32)
    .transform((v) => v.toUpperCase())
    .optional(),
  cnicNumber: cnicField.optional(),
  cnicIssueDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  cnicExpiryDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  cnicIsLifetime: z.boolean().optional(),
  cnicFamilyNumber: z.string().trim().min(3).max(32).optional(),
  nadraVerified: z.boolean().optional(),
  nadraStatus: z.enum(["VERIFIED", "PENDING", "EXPIRED", "MISMATCH", "UNVERIFIED"]).optional(),
  nadraTrackingId: z.string().trim().max(64).optional().nullable(),
  nadraRemarks: z.string().trim().max(500).optional().nullable(),
  photoUrl: z.string().max(2_500_000).optional().nullable(),

  fullName: z.string().trim().min(2).max(180).optional(),
  guardianName: z.string().trim().min(2).max(180).optional(),
  dateOfBirth: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  gender: z.enum(["FEMALE", "MALE", "NON_BINARY"]).optional(),
  phone: z.string().trim().min(6).max(40).optional(),
  email: emailOptionalField,

  houseNumber: z.string().trim().min(1).max(40).optional(),
  streetNumber: z.string().trim().min(1).max(40).optional(),
  sectorOrBlock: z.string().trim().max(80).optional().nullable(),
  permanentAddress: z.string().trim().min(3).max(600).optional(),
  currentHouseNumber: z.string().trim().max(40).optional().nullable(),
  currentStreetNumber: z.string().trim().max(40).optional().nullable(),
  currentAddress: z.string().trim().min(3).max(600).optional(),
  address: z.string().trim().max(600).optional(),
  postalCode: z.string().trim().min(3).max(24).optional(),
  householdCode: z.string().trim().min(2).max(32).optional(),
  nationalIdLast4: z.string().trim().max(8).optional(),

  ntnNumber: z.string().trim().max(32).optional().nullable(),
  isTaxFiler: z.boolean().optional(),
  educationLevel: z
    .enum([
      "UNFORMAL",
      "PRIMARY",
      "MIDDLE",
      "MATRIC",
      "INTERMEDIATE",
      "DIPLOMA",
      "BACHELORS",
      "MASTERS",
      "MPHIL_PHD",
      "RELIGIOUS",
    ])
    .optional(),
  educationDetail: z.string().trim().max(160).optional().nullable(),
  occupation: z.string().trim().max(120).optional().nullable(),
  businessName: z.string().trim().max(180).optional().nullable(),

  memberFromDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  familyMembersCount: z.coerce.number().int().min(1).max(60).optional(),
  voterMembersCount: z.coerce.number().int().min(0).max(60).optional(),

  hasDisability: z.boolean().optional(),
  disabilityType: z
    .enum([
      "NONE",
      "PHYSICAL_MOBILITY",
      "VISUAL",
      "HEARING",
      "SPEECH",
      "INTELLECTUAL",
      "MULTIPLE",
    ])
    .optional(),
  disabilityCertificateNo: z.string().trim().max(64).optional().nullable(),
  disabilityNotes: z.string().trim().max(500).optional().nullable(),

  residencyStatus: z.enum(["IN_PAKISTAN", "ABROAD"]).optional(),
  abroadCountry: z.string().trim().max(100).optional().nullable(),
  abroadCity: z.string().trim().max(100).optional().nullable(),

  isDeceased: z.boolean().optional(),
  dateOfDeath: optionalDateField,
  deathCertificateNo: z.string().trim().max(64).optional().nullable(),

  constituencyId: z.coerce.number().int().positive().optional(),
  pollingStationId: z.coerce.number().int().positive().optional().nullable(),
  status: z
    .enum(["VERIFIED", "PENDING", "TRANSFERRED", "FLAGGED", "DECEASED", "INACTIVE"])
    .optional(),
  voterCategory: z
    .enum(["GENERAL", "FIRST_TIME", "SENIOR", "PWD", "SERVICE", "OVERSEAS"])
    .optional(),
  partNumber: z.string().trim().max(24).optional(),
  verificationNotes: z.string().trim().max(1000).optional().nullable(),
  votedLastCycle: z.boolean().optional(),
});

export const familyMemberCreateSchema = z.object({
  fullName: z.string().trim().min(2, "Member name is required").max(180),
  cnicNumber: z
    .string()
    .trim()
    .transform((v) => formatCnicInput(v))
    .refine((v) => /^[1-8]\d{4}-\d{7}-\d$/.test(v), {
      message: "Enter valid 13-digit CNIC / B-Form (XXXXX-XXXXXXX-X)",
    }),
  relation: z.enum([
    "SPOUSE",
    "FATHER",
    "MOTHER",
    "SON",
    "DAUGHTER",
    "BROTHER",
    "SISTER",
    "GRANDPARENT",
    "OTHER",
  ]),
  dateOfBirth: optionalDateField,
  gender: z.enum(["FEMALE", "MALE", "NON_BINARY"]).default("MALE"),
  isVoter: z.boolean().default(false),
  isDeceased: z.boolean().default(false),
  hasDisability: z.boolean().default(false),
  residencyStatus: z.enum(["IN_PAKISTAN", "ABROAD"]).default("IN_PAKISTAN"),
  abroadLocation: z.string().trim().max(120).optional().nullable(),
  mobileNumber: z.string().trim().max(40).optional().nullable(),
});

export const biometricVerifySchema = z.object({
  modality: z.enum(["FACE", "THUMB"]),
  fingerType: z
    .enum(["RIGHT_THUMB", "LEFT_THUMB", "RIGHT_INDEX", "LEFT_INDEX"])
    .optional()
    .default("RIGHT_THUMB"),
  captureDataUrl: z.string().max(2_500_000).optional().nullable(),
  livenessPassed: z.boolean().optional().default(true),
  qualityScore: z.coerce.number().min(0).max(100).optional(),
});

export const nadraCheckSchema = z.object({
  cnicNumber: cnicField,
  fullName: z.string().trim().min(2).max(180),
  dateOfBirth: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/),
  gender: z.enum(["FEMALE", "MALE", "NON_BINARY"]).default("MALE"),
  cnicIssueDate: optionalDateField,
  cnicExpiryDate: optionalDateField,
  cnicIsLifetime: z.boolean().optional().default(false),
  isDeceased: z.boolean().optional().default(false),
});

export const voterBulkActionSchema = z.object({
  voterIds: z.array(z.coerce.number().int().positive()).min(1).max(200),
  action: z.enum(["VERIFY", "FLAG", "PENDING", "INACTIVE", "DECEASED", "TRANSFER", "NADRA_VERIFY"]),
  constituencyId: z.coerce.number().int().positive().optional(),
  pollingStationId: z.coerce.number().int().positive().optional().nullable(),
  notes: z.string().trim().max(500).optional(),
});

export const transferCreateSchema = z.object({
  voterId: z.coerce.number().int().positive("Select a voter"),
  toConstituencyId: z.coerce.number().int().positive("Select destination constituency"),
  toPollingStationId: z.coerce.number().int().positive().optional().nullable(),
  reason: z.string().trim().min(5, "Provide relocation reason").max(600),
  proofDocumentRef: z.string().trim().min(3, "Provide document reference").max(120),
});

export const transferReviewSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"]),
  reviewNotes: z.string().trim().max(500).optional(),
  toPollingStationId: z.coerce.number().int().positive().optional().nullable(),
});

export const loginSchema = z.object({
  email: emailRequiredField,
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Full name is required").max(160),
  email: emailRequiredField,
  password: z.string().min(8, "Password must be at least 8 characters").max(120),
  department: z.string().trim().min(2).max(120).default("District Electoral Division"),
  role: z.enum(["CHIEF_ADMIN", "DISTRICT_OFFICER", "AUDITOR"]).default("DISTRICT_OFFICER"),
});

export const demoSwitchSchema = z.object({
  role: z.enum(["CHIEF_ADMIN", "DISTRICT_OFFICER", "AUDITOR"]),
});
