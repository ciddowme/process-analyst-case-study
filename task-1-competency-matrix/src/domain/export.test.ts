import { describe, expect, it } from "vitest";
import { MATRIX_DATASET } from "./dataset";
import { createDefaultFilterState } from "./analytics";
import { JsonExportSchema, type MatrixFilterState } from "./schema";
import { buildCsvExport, buildJsonExport, sanitizeCsvCell } from "./export";

const MANAGER_FILTER: MatrixFilterState = createDefaultFilterState("e05");

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      cells.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current);
  return cells;
}

describe("export.ts CSV formula injection & RFC 4180 sanitization", () => {
  it("neutralizes formula injection prefixes including leading whitespace and newlines", () => {
    expect(sanitizeCsvCell("=SUM(A1)")).toBe("'=SUM(A1)");
    expect(sanitizeCsvCell("+cmd")).toBe("'+cmd");
    expect(sanitizeCsvCell("-1+1")).toBe("'-1+1");
    expect(sanitizeCsvCell("@SUM")).toBe("'@SUM");
    expect(sanitizeCsvCell("\t=1")).toBe("'\t=1");
    expect(sanitizeCsvCell("\r=1")).toBe("\"'\\r=1\"".replace("\\r", "\r"));
    expect(sanitizeCsvCell("\n=1+1")).toBe('"\'\n=1+1"');
    expect(sanitizeCsvCell(" =SUM(A1)")).toBe("' =SUM(A1)");
    expect(sanitizeCsvCell(" +cmd")).toBe("' +cmd");
    expect(sanitizeCsvCell("\u00A0-1")).toBe("'\u00A0-1");
  });

  it("applies RFC 4180 quoting for commas, quotes, and newlines", () => {
    expect(sanitizeCsvCell('a, "b"')).toBe('"a, ""b"""');
    expect(sanitizeCsvCell("line1\nline2")).toBe('"line1\nline2"');
    expect(sanitizeCsvCell("=1,2")).toBe("\"'=1,2\"");
    expect(sanitizeCsvCell("plain")).toBe("plain");
  });
});

describe("export.ts JSON export & RBAC isolation", () => {
  it("builds schema-valid manager JSON export with appliedFilters, artifacts, TTL lists, and triggers", () => {
    const json = buildJsonExport(MATRIX_DATASET, MANAGER_FILTER);
    const parsed = JsonExportSchema.safeParse(json);
    expect(parsed.success).toBe(true);
    expect(json.syntheticData).toBe(true);
    expect(json.roleMode).toBe("manager");
    if (json.roleMode !== "manager") return;

    expect(json.title).toBe("Матрица компетенций команды процессного анализа");
    expect(json.cbDisclaimer).toContain("бюджета ФОТ");
    expect(json.asOfDate).toBe("2026-12-11");
    expect(json.appliedFilters).toEqual(MANAGER_FILTER);
    expect(json.activeEmployeeCount).toBe(10);
    expect(json.staleAiCalibrationEmployeeIds).toEqual(["e04", "e06"]);
    expect(json.staleStandardCalibrationEmployeeIds).toEqual([]);
    expect(json.employees).toHaveLength(10);
    expect(json.employees[0]!.artifacts.length).toBeGreaterThanOrEqual(2);
    expect(json.competencySummaries[0]!.staleCarrierEmployeeIds).toEqual([]);
    expect(json.triggers.potentialCalibrations.map((p) => p.employeeId)).toEqual([
      "e02",
      "e07",
    ]);
    expect(json.triggers.blockedStaleCalibrations).toEqual([]);
  });

  it("handles manager JSON export with filters, excludedEmployeeIds, blocked_stale, |A|=1, and |A|=0", () => {
    // Excluded e02 + grade Senior filter
    const filteredJson = buildJsonExport(MATRIX_DATASET, {
      ...MANAGER_FILTER,
      grade: "Senior",
      excludedEmployeeIds: ["e02", "e02", "ghost"],
    });
    expect(JsonExportSchema.safeParse(filteredJson).success).toBe(true);
    if (filteredJson.roleMode !== "manager") return;
    expect(filteredJson.excludedEmployeeIds).toEqual(["e02"]);
    expect(filteredJson.activeEmployeeCount).toBe(9);
    const e02Row = filteredJson.employees.find((e) => e.id === "e02")!;
    expect(e02Row.excluded).toBe(true);
    expect(e02Row.potentialCalibration).toEqual({
      status: "excluded",
      eligible: false,
      nextGrade: null,
      aiCalibrationStale: false,
      standardCalibrationStale: false,
    });
    expect(filteredJson.triggers.potentialCalibrations.map((p) => p.employeeId)).toEqual([
      "e07",
    ]);

    // Blocked stale candidate in manager JSON
    const dsStale = structuredClone(MATRIX_DATASET);
    dsStale.employees.find((e) => e.id === "e07")!.lastCalibrationDate = "2026-06-13";
    const staleJson = buildJsonExport(dsStale, MANAGER_FILTER);
    expect(JsonExportSchema.safeParse(staleJson).success).toBe(true);
    if (staleJson.roleMode === "manager") {
      expect(
        staleJson.triggers.blockedStaleCalibrations.map((b) => b.employeeId)
      ).toEqual(["e07"]);
      expect(
        staleJson.triggers.potentialCalibrations.map((p) => p.employeeId)
      ).toEqual(["e02"]);
    }

    // |A| = 1
    const nineExcluded = MATRIX_DATASET.employees
      .filter((e) => e.id !== "e10")
      .map((e) => e.id);
    const json1 = buildJsonExport(MATRIX_DATASET, {
      ...MANAGER_FILTER,
      excludedEmployeeIds: nineExcluded,
    });
    expect(JsonExportSchema.safeParse(json1).success).toBe(true);
    if (json1.roleMode === "manager") {
      expect(json1.activeEmployeeCount).toBe(1);
      expect(json1.triggers.systemicFailures).toEqual([]);
    }

    // |A| = 0
    const allExcluded = MATRIX_DATASET.employees.map((e) => e.id);
    const json0 = buildJsonExport(MATRIX_DATASET, {
      ...MANAGER_FILTER,
      excludedEmployeeIds: allExcluded,
    });
    expect(JsonExportSchema.safeParse(json0).success).toBe(true);
    if (json0.roleMode === "manager") {
      expect(json0.activeEmployeeCount).toBe(0);
      expect(json0.triggers.busFactor).toEqual([]);
      expect(json0.triggers.systemicFailures).toEqual([]);
      expect(json0.triggers.potentialCalibrations).toEqual([]);
    }
  });

  it("builds schema-valid employee JSON export for e05 without nextGrade, with peerExperts synced to visibleCompetencies", () => {
    const json = buildJsonExport(MATRIX_DATASET, {
      ...MANAGER_FILTER,
      roleMode: "employee",
      viewerEmployeeId: "e05",
      categoryId: "it_systems",
      excludedEmployeeIds: ["e03"], // must be ignored in employee mode
    });
    const parsed = JsonExportSchema.safeParse(json);
    expect(parsed.success).toBe(true);
    expect(json.syntheticData).toBe(true);
    expect(json.roleMode).toBe("employee");
    if (json.roleMode !== "employee") return;

    expect(json.viewerEmployeeId).toBe("e05");
    expect(json.viewerProfile.id).toBe("e05");
    expect(json.viewerProfile.coreClosedCount).toBe(7);
    expect(json.viewerProfile.coreTotalCount).toBe(10);
    expect(json.viewerProfile.aiCalibrationStale).toBe(false);
    expect(json.viewerProfile.standardCalibrationStale).toBe(false);
    expect("potentialCalibration" in json.viewerProfile).toBe(false);
    expect(json.teamSummary).toHaveLength(4);

    // Filtered to it_systems: fw_metrics gap must NOT be in peerExperts
    expect(json.viewerProfile.peerExperts.map((p) => p.competencyId)).toEqual([
      "it_vibecoding",
      "it_llm_security",
    ]);

    const vibePeers = json.viewerProfile.peerExperts.find(
      (p) => p.competencyId === "it_vibecoding"
    );
    expect(vibePeers?.experts.map((e) => e.id)).toEqual([
      "e03",
      "e02",
      "e01",
      "e07",
    ]);

    const serialized = JSON.stringify(json);
    expect(serialized).not.toContain("Мария Новикова");
    expect(serialized).not.toContain("Татьяна Смирнова");
    expect(serialized).not.toContain("nextGrade");
    expect(serialized).not.toContain("busFactorStatus");
    expect(serialized).not.toContain("carriersCount");
    expect(vibePeers?.experts.every((e) => !("score" in e))).toBe(true);
  });

  it("builds schema-valid employee JSON export for e02 without nextGrade or Senior -> Lead", () => {
    const json = buildJsonExport(MATRIX_DATASET, {
      ...MANAGER_FILTER,
      roleMode: "employee",
      viewerEmployeeId: "e02",
    });
    const parsed = JsonExportSchema.safeParse(json);
    expect(parsed.success).toBe(true);
    expect(json.roleMode).toBe("employee");
    if (json.roleMode !== "employee") return;

    expect(json.viewerProfile.coreClosedCount).toBe(10);
    expect(json.viewerProfile.coreTotalCount).toBe(10);
    expect(json.viewerProfile.peerExperts).toEqual([]);
    const serialized = JSON.stringify(json);
    expect(serialized).not.toContain("nextGrade");
    expect(serialized).not.toContain("Senior -> Lead");
    expect(serialized).not.toContain("Максим Орлов");
  });
});

describe("export.ts CSV export & RBAC row isolation", () => {
  it("outputs UTF-8 BOM, separate numeric score/gap columns, zero X/Y fractions, and neutral potential status in manager CSV", () => {
    const csv = buildCsvExport(MATRIX_DATASET, {
      ...MANAGER_FILTER,
      excludedEmployeeIds: ["e02"],
    });
    expect(csv.startsWith("\uFEFF")).toBe(true);
    const lines = csv.slice(1).trim().split("\n");
    expect(lines).toHaveLength(11); // 1 header + 10 employees
    expect(lines[0]).toContain("coreClosedCount,coreTotalCount");
    expect(lines[0]).toContain("it_jira_confluence_score,it_jira_confluence_gap");
    expect(lines[0]).toContain("potentialCalibration,cbDisclaimer");
    expect(lines[1]).toContain(MATRIX_DATASET.syntheticNotice);
    expect(lines[1]).toContain("бюджета ФОТ");

    // Every single cell must NOT match X/Y fraction format
    for (const line of lines) {
      for (const cell of parseCsvLine(line)) {
        expect(cell).not.toMatch(/^\d+\/\d+$/);
      }
    }

    // e02 is excluded -> status excluded; e07 -> calibration_candidate; no Middle -> Senior labels
    expect(lines[2]).toContain(",excluded,");
    expect(lines[7]).toContain(",calibration_candidate,");
    expect(csv).not.toContain("Middle -> Senior");
    expect(csv).not.toContain("Senior -> Lead");
  });

  it("outputs metadata row __no_rows__ when filtered selection is empty", () => {
    const emptyCsv = buildCsvExport(MATRIX_DATASET, {
      ...MANAGER_FILTER,
      search: "НесуществующийАналитик",
    });
    expect(emptyCsv.startsWith("\uFEFF")).toBe(true);
    const lines = emptyCsv.slice(1).trim().split("\n");
    expect(lines).toHaveLength(2); // 1 header + 1 __no_rows__ metadata row
    expect(lines[1]).toContain("__no_rows__");
    expect(lines[1]).toContain("manager");
    expect(lines[1]).toContain(MATRIX_DATASET.asOfDate);
    expect(lines[1]).toContain(MATRIX_DATASET.syntheticNotice);
    expect(parseCsvLine(lines[1]!).length).toBe(parseCsvLine(lines[0]!).length);

    // Incompatible column filters (0 competencies) also syncs to empty export
    const zeroColsJson = buildJsonExport(MATRIX_DATASET, {
      ...MANAGER_FILTER,
      categoryId: "soft_skills",
      criticality: "specialization",
    });
    expect(zeroColsJson.roleMode).toBe("manager");
    if (zeroColsJson.roleMode === "manager") {
      expect(zeroColsJson.employees).toEqual([]);
    }
    const zeroColsCsv = buildCsvExport(MATRIX_DATASET, {
      ...MANAGER_FILTER,
      categoryId: "soft_skills",
      criticality: "specialization",
    });
    const zeroColsLines = zeroColsCsv.slice(1).trim().split("\n");
    expect(zeroColsLines).toHaveLength(2);
    expect(zeroColsLines[1]).toContain("__no_rows__");
  });

  it("outputs only 1 data row without potentialCalibration or nextGrade in employee CSV and sanitizes dangerous values", () => {
    const csvE02 = buildCsvExport(MATRIX_DATASET, {
      ...MANAGER_FILTER,
      roleMode: "employee",
      viewerEmployeeId: "e02",
    });
    expect(csvE02.startsWith("\uFEFF")).toBe(true);
    const lines = csvE02.slice(1).trim().split("\n");
    expect(lines).toHaveLength(2); // 1 header + 1 employee row
    expect(lines[0]).not.toContain("potentialCalibration");
    expect(csvE02).not.toContain("nextGrade");
    expect(csvE02).not.toContain("Senior -> Lead");
    expect(csvE02).not.toContain("calibration_candidate");
    expect(csvE02).not.toContain("Максим Орлов");

    for (const line of lines) {
      for (const cell of parseCsvLine(line)) {
        expect(cell).not.toMatch(/^\d+\/\d+$/);
      }
    }

    const tainted = structuredClone(MATRIX_DATASET);
    tainted.employees[4]!.name = '=HYPERLINK("http://evil")';
    const taintedCsv = buildCsvExport(tainted, {
      ...MANAGER_FILTER,
      roleMode: "employee",
      viewerEmployeeId: "e05",
    });
    expect(taintedCsv).toContain("'=HYPERLINK(\"\"http://evil\"\")");
  });
});
