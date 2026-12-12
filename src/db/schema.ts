import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 160 }).notNull(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: varchar("role", { length: 40 }).notNull().default("DISTRICT_OFFICER"), // CHIEF_ADMIN | DISTRICT_OFFICER | AUDITOR
  department: varchar("department", { length: 120 }).notNull().default("Electoral Roll Division"),
  avatarUrl: text("avatar_url"),
  badgeCode: varchar("badge_code", { length: 40 }).notNull().unique(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const constituencies = pgTable(
  "constituencies",
  {
    id: serial("id").primaryKey(),
    code: varchar("code", { length: 32 }).notNull().unique(),
    name: varchar("name", { length: 160 }).notNull(),
    stateOrRegion: varchar("state_or_region", { length: 120 }).notNull(),
    tier: varchar("tier", { length: 40 }).notNull().default("PARLIAMENTARY"), // PARLIAMENTARY | ASSEMBLY | MUNICIPAL
    reservationType: varchar("reservation_type", { length: 40 }).notNull().default("GENERAL"), // GENERAL | RESERVED_A | RESERVED_B | WOMEN_QUOTA
    returningOfficer: varchar("returning_officer", { length: 160 }).notNull(),
    officerContact: varchar("officer_contact", { length: 120 }).notNull(),
    targetPopulation: integer("target_population").notNull().default(25),
    pollingWardsCount: integer("polling_wards_count").notNull().default(12),
    historicalTurnoutPct: numeric("historical_turnout_pct", { precision: 5, scale: 2 })
      .notNull()
      .default("68.50"),
    areaSqKm: numeric("area_sq_km", { precision: 8, scale: 2 }).notNull().default("140.00"),
    status: varchar("status", { length: 32 }).notNull().default("ACTIVE"), // ACTIVE | DELIMITATION_REVIEW | SEALED
    mapCol: integer("map_col").notNull().default(0),
    mapRow: integer("map_row").notNull().default(0),
    description: text("description"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("constituencies_region_idx").on(table.stateOrRegion),
    index("constituencies_tier_idx").on(table.tier),
    index("constituencies_status_idx").on(table.status),
  ]
);

export const pollingStations = pgTable(
  "polling_stations",
  {
    id: serial("id").primaryKey(),
    constituencyId: integer("constituency_id")
      .notNull()
      .references(() => constituencies.id, { onDelete: "cascade" }),
    stationCode: varchar("station_code", { length: 32 }).notNull().unique(),
    name: varchar("name", { length: 180 }).notNull(),
    wardNumber: varchar("ward_number", { length: 32 }).notNull(),
    address: text("address").notNull(),
    presidingOfficer: varchar("presiding_officer", { length: 140 }).notNull(),
    capacity: integer("capacity").notNull().default(20),
    accessible: boolean("accessible").notNull().default(true),
    evmUnits: integer("evm_units").notNull().default(3),
    status: varchar("status", { length: 32 }).notNull().default("READY"), // READY | INSPECTION | MAINTENANCE
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("polling_stations_constituency_idx").on(table.constituencyId),
    index("polling_stations_status_idx").on(table.status),
  ]
);

export const voters = pgTable(
  "voters",
  {
    id: serial("id").primaryKey(),
    epicNumber: varchar("epic_number", { length: 32 }).notNull().unique(),
    // Official Pakistan CNIC & NADRA Verisys
    cnicNumber: varchar("cnic_number", { length: 20 }).notNull().unique(),
    cnicIssueDate: varchar("cnic_issue_date", { length: 16 }).notNull().default("2019-06-15"),
    cnicExpiryDate: varchar("cnic_expiry_date", { length: 16 }).notNull().default("2029-06-15"),
    cnicIsLifetime: boolean("cnic_is_lifetime").notNull().default(false),
    cnicFamilyNumber: varchar("cnic_family_number", { length: 32 }).notNull().default("FRC-100001"),
    nadraVerified: boolean("nadra_verified").notNull().default(false),
    nadraStatus: varchar("nadra_status", { length: 24 }).notNull().default("UNVERIFIED"), // VERIFIED | PENDING | EXPIRED | MISMATCH | UNVERIFIED
    nadraTrackingId: varchar("nadra_tracking_id", { length: 64 }),
    nadraVerifiedAt: timestamp("nadra_verified_at"),
    nadraRemarks: text("nadra_remarks"),

    // Portrait Picture
    photoUrl: text("photo_url"),

    // Biometric Face & Thumb Recognition
    faceBiometricStatus: varchar("face_biometric_status", { length: 24 })
      .notNull()
      .default("NOT_ENROLLED"), // VERIFIED | ENROLLED | MISMATCH | NOT_ENROLLED
    faceMatchScore: numeric("face_match_score", { precision: 5, scale: 2 }),
    faceTemplateHash: varchar("face_template_hash", { length: 64 }),
    faceCaptureUrl: text("face_capture_url"),
    thumbBiometricStatus: varchar("thumb_biometric_status", { length: 24 })
      .notNull()
      .default("NOT_ENROLLED"), // VERIFIED | ENROLLED | MISMATCH | NOT_ENROLLED
    thumbMatchScore: numeric("thumb_match_score", { precision: 5, scale: 2 }),
    thumbFingerType: varchar("thumb_finger_type", { length: 32 }).default("RIGHT_THUMB"),
    thumbTemplateHash: varchar("thumb_template_hash", { length: 64 }),
    biometricVerifiedAt: timestamp("biometric_verified_at"),

    // Core Personal Identity
    fullName: varchar("full_name", { length: 180 }).notNull(),
    guardianName: varchar("guardian_name", { length: 180 }).notNull(),
    dateOfBirth: varchar("date_of_birth", { length: 16 }).notNull(),
    age: integer("age").notNull(),
    gender: varchar("gender", { length: 24 }).notNull(), // FEMALE | MALE | NON_BINARY
    phone: varchar("phone", { length: 40 }).notNull(),
    email: varchar("email", { length: 180 }),

    // Structured Street # / House # & Permanent vs Current Address
    houseNumber: varchar("house_number", { length: 40 }).notNull().default("H-1"),
    streetNumber: varchar("street_number", { length: 40 }).notNull().default("St-1"),
    sectorOrBlock: varchar("sector_or_block", { length: 80 }),
    permanentAddress: text("permanent_address").notNull().default(""),
    currentHouseNumber: varchar("current_house_number", { length: 40 }),
    currentStreetNumber: varchar("current_street_number", { length: 40 }),
    currentAddress: text("current_address").notNull().default(""),
    address: text("address").notNull(), // Combined display / search field
    postalCode: varchar("postal_code", { length: 24 }).notNull(),
    householdCode: varchar("household_code", { length: 32 }).notNull(),
    nationalIdLast4: varchar("national_id_last4", { length: 8 }).notNull(),

    // Tax, Education & Business Profile
    ntnNumber: varchar("ntn_number", { length: 32 }),
    isTaxFiler: boolean("is_tax_filer").notNull().default(false),
    educationLevel: varchar("education_level", { length: 40 }).notNull().default("BACHELORS"),
    educationDetail: varchar("education_detail", { length: 160 }),
    occupation: varchar("occupation", { length: 120 }),
    businessName: varchar("business_name", { length: 180 }),

    // Membership Tenure & Family Counts
    memberFromDate: varchar("member_from_date", { length: 16 }).notNull().default("2020-01-15"),
    familyMembersCount: integer("family_members_count").notNull().default(1),
    voterMembersCount: integer("voter_members_count").notNull().default(1),

    // معذوری (Disability / Special Accommodation)
    hasDisability: boolean("has_disability").notNull().default(false),
    disabilityType: varchar("disability_type", { length: 40 }).default("NONE"),
    disabilityCertificateNo: varchar("disability_certificate_no", { length: 64 }),
    disabilityNotes: text("disability_notes"),

    // Residency Location (Pakistan vs Abroad)
    residencyStatus: varchar("residency_status", { length: 24 }).notNull().default("IN_PAKISTAN"), // IN_PAKISTAN | ABROAD
    abroadCountry: varchar("abroad_country", { length: 100 }),
    abroadCity: varchar("abroad_city", { length: 100 }),

    // Deceased / Died Vital Record
    isDeceased: boolean("is_deceased").notNull().default(false),
    dateOfDeath: varchar("date_of_death", { length: 16 }),
    deathCertificateNo: varchar("death_certificate_no", { length: 64 }),

    // Constituency & Polling Booth Assignment
    constituencyId: integer("constituency_id")
      .notNull()
      .references(() => constituencies.id, { onDelete: "restrict" }),
    pollingStationId: integer("polling_station_id").references(() => pollingStations.id, {
      onDelete: "set null",
    }),
    previousConstituencyCode: varchar("previous_constituency_code", { length: 32 }),
    previousConstituencyName: varchar("previous_constituency_name", { length: 160 }),
    transferredAt: timestamp("transferred_at"),

    status: varchar("status", { length: 32 }).notNull().default("PENDING"), // VERIFIED | PENDING | TRANSFERRED | FLAGGED | DECEASED | INACTIVE
    voterCategory: varchar("voter_category", { length: 40 }).notNull().default("GENERAL"), // GENERAL | FIRST_TIME | SENIOR | PWD | SERVICE | OVERSEAS
    partNumber: varchar("part_number", { length: 24 }).notNull().default("P-01"),
    serialNumber: integer("serial_number").notNull().default(1),
    verificationNotes: text("verification_notes"),
    votedLastCycle: boolean("voted_last_cycle").notNull().default(false),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("voters_constituency_idx").on(table.constituencyId),
    index("voters_station_idx").on(table.pollingStationId),
    index("voters_status_idx").on(table.status),
    index("voters_gender_idx").on(table.gender),
    index("voters_name_idx").on(table.fullName),
    index("voters_phone_idx").on(table.phone),
    index("voters_cnic_idx").on(table.cnicNumber),
    index("voters_frc_idx").on(table.cnicFamilyNumber),
    index("voters_residency_idx").on(table.residencyStatus),
    index("voters_nadra_idx").on(table.nadraStatus),
    index("voters_disability_idx").on(table.hasDisability),
    index("voters_deceased_idx").on(table.isDeceased),
  ]
);

export const voterFamilyMembers = pgTable(
  "voter_family_members",
  {
    id: serial("id").primaryKey(),
    voterId: integer("voter_id")
      .notNull()
      .references(() => voters.id, { onDelete: "cascade" }),
    linkedVoterId: integer("linked_voter_id").references(() => voters.id, {
      onDelete: "set null",
    }),
    frcNumber: varchar("frc_number", { length: 32 }),
    fullName: varchar("full_name", { length: 180 }).notNull(),
    cnicNumber: varchar("cnic_number", { length: 20 }).notNull(),
    relation: varchar("relation", { length: 40 }).notNull(), // SPOUSE | FATHER | MOTHER | SON | DAUGHTER | BROTHER | SISTER | GRANDPARENT | OTHER
    dateOfBirth: varchar("date_of_birth", { length: 16 }),
    age: integer("age"),
    gender: varchar("gender", { length: 24 }).notNull().default("MALE"),
    isVoter: boolean("is_voter").notNull().default(false),
    isDeceased: boolean("is_deceased").notNull().default(false),
    hasDisability: boolean("has_disability").notNull().default(false),
    residencyStatus: varchar("residency_status", { length: 24 }).notNull().default("IN_PAKISTAN"),
    abroadLocation: varchar("abroad_location", { length: 120 }),
    mobileNumber: varchar("mobile_number", { length: 40 }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("family_voter_idx").on(table.voterId),
    index("family_cnic_idx").on(table.cnicNumber),
    index("family_frc_idx").on(table.frcNumber),
  ]
);

export const transferRequests = pgTable(
  "transfer_requests",
  {
    id: serial("id").primaryKey(),
    referenceCode: varchar("reference_code", { length: 36 }).notNull().unique(),
    voterId: integer("voter_id")
      .notNull()
      .references(() => voters.id, { onDelete: "cascade" }),
    fromConstituencyId: integer("from_constituency_id")
      .notNull()
      .references(() => constituencies.id, { onDelete: "cascade" }),
    toConstituencyId: integer("to_constituency_id")
      .notNull()
      .references(() => constituencies.id, { onDelete: "cascade" }),
    toPollingStationId: integer("to_polling_station_id").references(() => pollingStations.id, {
      onDelete: "set null",
    }),
    reason: text("reason").notNull(),
    proofDocumentRef: varchar("proof_document_ref", { length: 120 }).notNull(),
    status: varchar("status", { length: 24 }).notNull().default("PENDING"), // PENDING | APPROVED | REJECTED
    requestedBy: varchar("requested_by", { length: 160 }).notNull(),
    reviewedBy: varchar("reviewed_by", { length: 160 }),
    reviewNotes: text("review_notes"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    reviewedAt: timestamp("reviewed_at"),
  },
  (table) => [
    index("transfers_voter_idx").on(table.voterId),
    index("transfers_status_idx").on(table.status),
  ]
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: serial("id").primaryKey(),
    eventHash: varchar("event_hash", { length: 64 }).notNull(),
    actorName: varchar("actor_name", { length: 160 }).notNull(),
    actorRole: varchar("actor_role", { length: 40 }).notNull(),
    action: varchar("action", { length: 64 }).notNull(),
    entityType: varchar("entity_type", { length: 40 }).notNull(),
    entityId: varchar("entity_id", { length: 64 }).notNull(),
    summary: text("summary").notNull(),
    metadata: jsonb("metadata"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("audit_action_idx").on(table.action),
    index("audit_entity_idx").on(table.entityType, table.entityId),
    index("audit_created_idx").on(table.createdAt),
  ]
);

export type UserRecord = typeof users.$inferSelect;
export type ConstituencyRecord = typeof constituencies.$inferSelect;
export type PollingStationRecord = typeof pollingStations.$inferSelect;
export type VoterRecord = typeof voters.$inferSelect;
export type VoterFamilyMemberRecord = typeof voterFamilyMembers.$inferSelect;
export type TransferRequestRecord = typeof transferRequests.$inferSelect;
export type AuditLogRecord = typeof auditLogs.$inferSelect;
