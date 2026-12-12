import { NextResponse } from "next/server";
import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  auditLogs,
  constituencies,
  pollingStations,
  transferRequests,
  voterFamilyMembers,
  voters,
} from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { isCnicExpired } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureSeeded();

    const [
      allConstituencies,
      allStations,
      allVoters,
      allTransfers,
      recentAudit,
      [{ totalFamilyLinks }],
    ] = await Promise.all([
      db.select().from(constituencies).orderBy(constituencies.code),
      db.select().from(pollingStations).orderBy(pollingStations.stationCode),
      db
        .select({
          id: voters.id,
          epicNumber: voters.epicNumber,
          cnicNumber: voters.cnicNumber,
          cnicExpiryDate: voters.cnicExpiryDate,
          cnicIsLifetime: voters.cnicIsLifetime,
          nadraVerified: voters.nadraVerified,
          nadraStatus: voters.nadraStatus,
          faceBiometricStatus: voters.faceBiometricStatus,
          thumbBiometricStatus: voters.thumbBiometricStatus,
          fullName: voters.fullName,
          age: voters.age,
          gender: voters.gender,
          phone: voters.phone,
          householdCode: voters.householdCode,
          constituencyId: voters.constituencyId,
          pollingStationId: voters.pollingStationId,
          status: voters.status,
          voterCategory: voters.voterCategory,
          educationLevel: voters.educationLevel,
          ntnNumber: voters.ntnNumber,
          isTaxFiler: voters.isTaxFiler,
          hasDisability: voters.hasDisability,
          disabilityType: voters.disabilityType,
          residencyStatus: voters.residencyStatus,
          abroadCountry: voters.abroadCountry,
          abroadCity: voters.abroadCity,
          isDeceased: voters.isDeceased,
          familyMembersCount: voters.familyMembersCount,
          voterMembersCount: voters.voterMembersCount,
          votedLastCycle: voters.votedLastCycle,
          verificationNotes: voters.verificationNotes,
          createdAt: voters.createdAt,
        })
        .from(voters),
      db
        .select({
          id: transferRequests.id,
          referenceCode: transferRequests.referenceCode,
          voterId: transferRequests.voterId,
          fromConstituencyId: transferRequests.fromConstituencyId,
          toConstituencyId: transferRequests.toConstituencyId,
          reason: transferRequests.reason,
          proofDocumentRef: transferRequests.proofDocumentRef,
          status: transferRequests.status,
          requestedBy: transferRequests.requestedBy,
          createdAt: transferRequests.createdAt,
        })
        .from(transferRequests)
        .orderBy(desc(transferRequests.createdAt)),
      db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(10),
      db.select({ totalFamilyLinks: sql<number>`count(*)::int` }).from(voterFamilyMembers),
    ]);

    const totalVoters = allVoters.length;
    const statusCounts: Record<string, number> = {
      VERIFIED: 0,
      PENDING: 0,
      TRANSFERRED: 0,
      FLAGGED: 0,
      DECEASED: 0,
      INACTIVE: 0,
    };
    const genderCounts: Record<string, number> = {
      FEMALE: 0,
      MALE: 0,
      NON_BINARY: 0,
    };
    const categoryCounts: Record<string, number> = {
      GENERAL: 0,
      FIRST_TIME: 0,
      SENIOR: 0,
      PWD: 0,
      SERVICE: 0,
      OVERSEAS: 0,
    };
    const ageBuckets: Record<string, number> = {
      "18-25": 0,
      "26-40": 0,
      "41-60": 0,
      "60+": 0,
    };
    const educationCounts = new Map<string, number>();
    const abroadCountryCounts = new Map<string, number>();
    const disabilityTypeCounts = new Map<string, number>();

    let nadraVerifiedCount = 0;
    let expiredCnicCount = 0;
    let faceVerifiedCount = 0;
    let thumbVerifiedCount = 0;
    let fullBiometricCount = 0;
    let abroadVotersCount = 0;
    let disabilityVotersCount = 0;
    let deceasedVotersCount = 0;
    let ntnRegisteredCount = 0;
    let totalFamilyMembers = 0;
    let totalVoterMembers = 0;
    let votedLastCycleCount = 0;

    const votersByConst = new Map<number, typeof allVoters>();
    const voterCountByStation = new Map<number, number>();
    const phoneMap = new Map<
      string,
      Array<{ id: number; epicNumber: string; cnicNumber: string; fullName: string; constituencyId: number }>
    >();
    const monthlyMap = new Map<string, { month: string; registered: number; verified: number }>();
    const expiredCnicList: Array<{
      id: number;
      fullName: string;
      cnicNumber: string;
      cnicExpiryDate: string;
      constituencyId: number;
    }> = [];

    for (const v of allVoters) {
      statusCounts[v.status] = (statusCounts[v.status] ?? 0) + 1;
      genderCounts[v.gender] = (genderCounts[v.gender] ?? 0) + 1;
      categoryCounts[v.voterCategory] = (categoryCounts[v.voterCategory] ?? 0) + 1;

      if (v.age <= 25) ageBuckets["18-25"]++;
      else if (v.age <= 40) ageBuckets["26-40"]++;
      else if (v.age <= 60) ageBuckets["41-60"]++;
      else ageBuckets["60+"]++;

      if (v.nadraVerified || v.nadraStatus === "VERIFIED") nadraVerifiedCount++;
      if (v.nadraStatus === "EXPIRED" || isCnicExpired(v.cnicExpiryDate, v.cnicIsLifetime)) {
        expiredCnicCount++;
        expiredCnicList.push({
          id: v.id,
          fullName: v.fullName,
          cnicNumber: v.cnicNumber,
          cnicExpiryDate: v.cnicExpiryDate,
          constituencyId: v.constituencyId,
        });
      }
      if (v.faceBiometricStatus === "VERIFIED") faceVerifiedCount++;
      if (v.thumbBiometricStatus === "VERIFIED") thumbVerifiedCount++;
      if (v.faceBiometricStatus === "VERIFIED" && v.thumbBiometricStatus === "VERIFIED") {
        fullBiometricCount++;
      }
      if (v.residencyStatus === "ABROAD") {
        abroadVotersCount++;
        const key = v.abroadCountry || "Other Country";
        abroadCountryCounts.set(key, (abroadCountryCounts.get(key) ?? 0) + 1);
      }
      if (v.hasDisability) {
        disabilityVotersCount++;
        const dt = v.disabilityType || "PHYSICAL_MOBILITY";
        disabilityTypeCounts.set(dt, (disabilityTypeCounts.get(dt) ?? 0) + 1);
      }
      if (v.isDeceased || v.status === "DECEASED") deceasedVotersCount++;
      if (v.ntnNumber) ntnRegisteredCount++;
      totalFamilyMembers += v.familyMembersCount;
      totalVoterMembers += v.voterMembersCount;
      if (v.votedLastCycle) votedLastCycleCount++;

      educationCounts.set(v.educationLevel, (educationCounts.get(v.educationLevel) ?? 0) + 1);

      const list = votersByConst.get(v.constituencyId) ?? [];
      list.push(v);
      votersByConst.set(v.constituencyId, list);

      if (v.pollingStationId) {
        voterCountByStation.set(
          v.pollingStationId,
          (voterCountByStation.get(v.pollingStationId) ?? 0) + 1
        );
      }

      const normPhone = v.phone.replace(/\s+/g, "");
      const pList = phoneMap.get(normPhone) ?? [];
      pList.push({
        id: v.id,
        epicNumber: v.epicNumber,
        cnicNumber: v.cnicNumber,
        fullName: v.fullName,
        constituencyId: v.constituencyId,
      });
      phoneMap.set(normPhone, pList);

      const dt = new Date(v.createdAt);
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
      const label = dt.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
      const entry = monthlyMap.get(key) ?? { month: label, registered: 0, verified: 0 };
      entry.registered++;
      if (v.status === "VERIFIED") entry.verified++;
      monthlyMap.set(key, entry);
    }

    const constNameMap = new Map<number, { code: string; name: string }>();
    for (const c of allConstituencies) {
      constNameMap.set(c.id, { code: c.code, name: c.name });
    }

    const stationsByConst = new Map<number, typeof allStations>();
    let totalCapacity = 0;
    let readyStations = 0;
    let accessibleStations = 0;
    let totalEvmUnits = 0;

    for (const s of allStations) {
      totalCapacity += s.capacity;
      totalEvmUnits += s.evmUnits;
      if (s.status === "READY") readyStations++;
      if (s.accessible) accessibleStations++;
      const arr = stationsByConst.get(s.constituencyId) ?? [];
      arr.push(s);
      stationsByConst.set(s.constituencyId, arr);
    }

    const constituencyMetrics = allConstituencies.map((c) => {
      const cVoters = votersByConst.get(c.id) ?? [];
      const cStations = stationsByConst.get(c.id) ?? [];
      const registered = cVoters.length;
      const verified = cVoters.filter((v) => v.status === "VERIFIED").length;
      const pending = cVoters.filter((v) => v.status === "PENDING").length;
      const flagged = cVoters.filter((v) => v.status === "FLAGGED").length;
      const deceased = cVoters.filter((v) => v.isDeceased || v.status === "DECEASED").length;
      const abroad = cVoters.filter((v) => v.residencyStatus === "ABROAD").length;
      const disability = cVoters.filter((v) => v.hasDisability).length;
      const nadraOk = cVoters.filter((v) => v.nadraVerified || v.nadraStatus === "VERIFIED").length;
      const transferred = cVoters.filter((v) => v.status === "TRANSFERRED").length;
      const female = cVoters.filter((v) => v.gender === "FEMALE").length;
      const male = cVoters.filter((v) => v.gender === "MALE").length;
      const nonBinary = cVoters.filter((v) => v.gender === "NON_BINARY").length;
      const age18_25 = cVoters.filter((v) => v.age <= 25).length;
      const age26_40 = cVoters.filter((v) => v.age >= 26 && v.age <= 40).length;
      const age41_60 = cVoters.filter((v) => v.age >= 41 && v.age <= 60).length;
      const age60Plus = cVoters.filter((v) => v.age > 60).length;
      const capacity = cStations.reduce((sum, st) => sum + st.capacity, 0);
      const coveragePct =
        c.targetPopulation > 0 ? Math.min(100, (registered / c.targetPopulation) * 100) : 0;
      const verifiedPct = registered > 0 ? (verified / registered) * 100 : 0;

      return {
        id: c.id,
        code: c.code,
        name: c.name,
        shortName: c.name.split(" ").slice(0, 2).join(" "),
        stateOrRegion: c.stateOrRegion,
        tier: c.tier,
        reservationType: c.reservationType,
        returningOfficer: c.returningOfficer,
        status: c.status,
        mapCol: c.mapCol,
        mapRow: c.mapRow,
        targetPopulation: c.targetPopulation,
        historicalTurnoutPct: Number(c.historicalTurnoutPct),
        areaSqKm: Number(c.areaSqKm),
        stationCount: cStations.length,
        readyStations: cStations.filter((st) => st.status === "READY").length,
        capacity,
        registered,
        verified,
        pending,
        flagged,
        deceased,
        abroad,
        disability,
        nadraVerifiedPct: registered > 0 ? Number(((nadraOk / registered) * 100).toFixed(1)) : 0,
        transferred,
        female,
        male,
        nonBinary,
        age18_25,
        age26_40,
        age41_60,
        age60Plus,
        coveragePct: Number(coveragePct.toFixed(1)),
        verifiedPct: Number(verifiedPct.toFixed(1)),
      };
    });

    const regionMap = new Map<
      string,
      {
        region: string;
        constituencies: number;
        registered: number;
        verified: number;
        target: number;
        stations: number;
        avgTurnout: number;
      }
    >();
    for (const cm of constituencyMetrics) {
      const r = regionMap.get(cm.stateOrRegion) ?? {
        region: cm.stateOrRegion,
        constituencies: 0,
        registered: 0,
        verified: 0,
        target: 0,
        stations: 0,
        avgTurnout: 0,
      };
      r.constituencies++;
      r.registered += cm.registered;
      r.verified += cm.verified;
      r.target += cm.targetPopulation;
      r.stations += cm.stationCount;
      r.avgTurnout += cm.historicalTurnoutPct;
      regionMap.set(cm.stateOrRegion, r);
    }
    const regionalMetrics = Array.from(regionMap.values()).map((r) => ({
      ...r,
      avgTurnout: Number((r.avgTurnout / Math.max(1, r.constituencies)).toFixed(1)),
      verifiedPct: r.registered > 0 ? Number(((r.verified / r.registered) * 100).toFixed(1)) : 0,
    }));

    const duplicatePhones = Array.from(phoneMap.entries())
      .filter(([, list]) => list.length > 1)
      .map(([phone, list]) => ({
        phone,
        count: list.length,
        voters: list.map((v) => ({
          ...v,
          constituencyCode: constNameMap.get(v.constituencyId)?.code ?? "",
          constituencyName: constNameMap.get(v.constituencyId)?.name ?? "",
        })),
      }));

    const stationLoads = allStations.map((s) => {
      const assigned = voterCountByStation.get(s.id) ?? 0;
      const pct = s.capacity > 0 ? Number(((assigned / s.capacity) * 100).toFixed(1)) : 0;
      return {
        id: s.id,
        stationCode: s.stationCode,
        name: s.name,
        constituencyId: s.constituencyId,
        constituencyCode: constNameMap.get(s.constituencyId)?.code ?? "",
        assigned,
        capacity: s.capacity,
        utilizationPct: pct,
        status: s.status,
        accessible: s.accessible,
      };
    });

    const voterNameMap = new Map(allVoters.map((v) => [v.id, v]));
    const pendingTransfers = allTransfers
      .filter((t) => t.status === "PENDING")
      .slice(0, 6)
      .map((t) => ({
        ...t,
        voterName: voterNameMap.get(t.voterId)?.fullName ?? "Unknown Elector",
        voterEpic: voterNameMap.get(t.voterId)?.cnicNumber ?? "—",
        fromCode: constNameMap.get(t.fromConstituencyId)?.code ?? "—",
        fromName: constNameMap.get(t.fromConstituencyId)?.name ?? "—",
        toCode: constNameMap.get(t.toConstituencyId)?.code ?? "—",
        toName: constNameMap.get(t.toConstituencyId)?.name ?? "—",
      }));

    const registrationTrend = Array.from(monthlyMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, v]) => v);

    const [{ totalAuditCount }] = await db
      .select({ totalAuditCount: sql<number>`count(*)::int` })
      .from(auditLogs);

    const avgTurnout =
      allConstituencies.length > 0
        ? allConstituencies.reduce((sum, c) => sum + Number(c.historicalTurnoutPct), 0) /
          allConstituencies.length
        : 0;

    return NextResponse.json({
      kpis: {
        totalVoters,
        verifiedVoters: statusCounts.VERIFIED,
        verifiedPct:
          totalVoters > 0 ? Number(((statusCounts.VERIFIED / totalVoters) * 100).toFixed(1)) : 0,
        pendingVoters: statusCounts.PENDING,
        flaggedVoters: statusCounts.FLAGGED,
        transferredVoters: statusCounts.TRANSFERRED,
        deceasedVoters: deceasedVotersCount,
        inactiveVoters: statusCounts.INACTIVE,
        nadraVerifiedCount,
        nadraVerifiedPct:
          totalVoters > 0 ? Number(((nadraVerifiedCount / totalVoters) * 100).toFixed(1)) : 0,
        expiredCnicCount,
        faceVerifiedCount,
        thumbVerifiedCount,
        fullBiometricCount,
        fullBiometricPct:
          totalVoters > 0 ? Number(((fullBiometricCount / totalVoters) * 100).toFixed(1)) : 0,
        abroadVotersCount,
        inPakistanCount: totalVoters - abroadVotersCount,
        disabilityVotersCount,
        ntnRegisteredCount,
        totalFamilyLinks,
        totalFamilyMembers,
        totalVoterMembers,
        totalConstituencies: allConstituencies.length,
        activeConstituencies: allConstituencies.filter((c) => c.status === "ACTIVE").length,
        sealedConstituencies: allConstituencies.filter((c) => c.status === "SEALED").length,
        reviewConstituencies: allConstituencies.filter((c) => c.status === "DELIMITATION_REVIEW")
          .length,
        totalStations: allStations.length,
        readyStations,
        accessibleStations,
        accessiblePct:
          allStations.length > 0
            ? Number(((accessibleStations / allStations.length) * 100).toFixed(1))
            : 0,
        totalCapacity,
        totalEvmUnits,
        capacityUtilizationPct:
          totalCapacity > 0 ? Number(((totalVoters / totalCapacity) * 100).toFixed(1)) : 0,
        pendingTransfersCount: allTransfers.filter((t) => t.status === "PENDING").length,
        avgHistoricalTurnoutPct: Number(avgTurnout.toFixed(1)),
        priorCycleVotedPct:
          totalVoters > 0 ? Number(((votedLastCycleCount / totalVoters) * 100).toFixed(1)) : 0,
        totalAuditCount,
        duplicatePhoneClusters: duplicatePhones.length,
      },
      statusBreakdown: Object.entries(statusCounts).map(([status, count]) => ({ status, count })),
      genderBreakdown: Object.entries(genderCounts).map(([gender, count]) => ({ gender, count })),
      categoryBreakdown: Object.entries(categoryCounts).map(([category, count]) => ({
        category,
        count,
      })),
      ageBreakdown: Object.entries(ageBuckets).map(([bracket, count]) => ({ bracket, count })),
      educationBreakdown: Array.from(educationCounts.entries())
        .map(([level, count]) => ({ level, count }))
        .sort((a, b) => b.count - a.count),
      abroadBreakdown: Array.from(abroadCountryCounts.entries())
        .map(([country, count]) => ({ country, count }))
        .sort((a, b) => b.count - a.count),
      disabilityBreakdown: Array.from(disabilityTypeCounts.entries())
        .map(([type, count]) => ({ type, count }))
        .sort((a, b) => b.count - a.count),
      constituencyMetrics,
      regionalMetrics,
      registrationTrend,
      pendingTransfers,
      recentAudit,
      anomalies: {
        duplicatePhones,
        expiredCnics: expiredCnicList.slice(0, 12).map((e) => ({
          ...e,
          constituencyCode: constNameMap.get(e.constituencyId)?.code ?? "",
        })),
        flaggedVoters: allVoters
          .filter((v) => v.status === "FLAGGED")
          .slice(0, 12)
          .map((v) => ({
            id: v.id,
            epicNumber: v.epicNumber,
            cnicNumber: v.cnicNumber,
            fullName: v.fullName,
            phone: v.phone,
            notes: v.verificationNotes,
            constituencyCode: constNameMap.get(v.constituencyId)?.code ?? "",
            constituencyName: constNameMap.get(v.constituencyId)?.name ?? "",
          })),
        highLoadStations: stationLoads
          .filter((s) => s.utilizationPct >= 50 || s.status !== "READY")
          .sort((a, b) => b.utilizationPct - a.utilizationPct)
          .slice(0, 10),
      },
      regions: Array.from(new Set(allConstituencies.map((c) => c.stateOrRegion))).sort(),
    });
  } catch (err) {
    console.error("Analytics overview error:", err);
    return NextResponse.json({ error: "Failed to load electoral analytics." }, { status: 500 });
  }
}

export async function HEAD() {
  await db
    .select({ id: constituencies.id })
    .from(constituencies)
    .where(eq(constituencies.id, 1))
    .limit(1);
  return new NextResponse(null, { status: 200 });
}
