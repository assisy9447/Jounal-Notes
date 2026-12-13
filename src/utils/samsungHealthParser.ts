export interface SamsungHealthDaySummary {
  date: string; // YYYY-MM-DD
  steps?: number;
  distanceMeters?: number;
  calories?: number;
  waterMl?: number;
  sourceLabel: string;
}

export interface SamsungHealthParseResult {
  days: SamsungHealthDaySummary[];
  detectedFiles: string[];
  warnings: string[];
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function normalizeDateKey(raw: string | number | undefined): string | null {
  if (raw === undefined || raw === null) return null;
  const str = String(raw).trim();
  if (!str) return null;

  // Unix timestamp in ms or seconds
  if (/^\d{10,14}$/.test(str)) {
    const num = Number(str);
    const ms = str.length <= 10 ? num * 1000 : num;
    const d = new Date(ms);
    if (!Number.isNaN(d.getTime())) {
      return d.toISOString().slice(0, 10);
    }
  }

  // ISO or YYYY-MM-DD HH:mm:ss
  const isoMatch = str.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const [, y, m, day] = isoMatch;
    return `${y}-${m.padStart(2, '0')}-${day.padStart(2, '0')}`;
  }

  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return null;
}

function parseNumber(val: string | number | undefined): number | null {
  if (val === undefined || val === null) return null;
  const cleaned = String(val).replace(/[^0-9.-]/g, '');
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function findHeaderRow(lines: string[], requiredTokens: string[][]): {
  headerIndex: number;
  headers: string[];
} | null {
  const maxInspect = Math.min(lines.length, 6);
  for (let i = 0; i < maxInspect; i++) {
    const cols = splitCsvLine(lines[i]).map((c) => c.toLowerCase().replace(/^"|"$/g, '').trim());
    const matchesAllGroups = requiredTokens.every((group) =>
      group.some((token) => cols.some((col) => col === token || col.endsWith(`.${token}`))),
    );
    if (matchesAllGroups) {
      return { headerIndex: i, headers: cols };
    }
  }
  return null;
}

function findCol(headers: string[], candidates: string[]): number {
  for (const cand of candidates) {
    const exact = headers.findIndex((h) => h === cand || h.endsWith(`.${cand}`));
    if (exact !== -1) return exact;
  }
  return -1;
}

export function parseSamsungHealthCsv(
  fileName: string,
  content: string,
  map: Map<string, SamsungHealthDaySummary>,
  detectedFiles: string[],
  warnings: string[],
): void {
  const lines = content
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    warnings.push(`"${fileName}" appears empty or has no data rows.`);
    return;
  }

  const lowerName = fileName.toLowerCase();

  // 1) Try Samsung Health Step Daily Trend / Steps CSV
  const stepHeader = findHeaderRow(lines, [
    ['day_time', 'start_time', 'create_time', 'date'],
    ['count', 'step_count', 'steps'],
  ]);

  if (stepHeader && !lowerName.includes('water')) {
    const { headerIndex, headers } = stepHeader;
    const dateIdx = findCol(headers, ['day_time', 'start_time', 'create_time', 'date']);
    const countIdx = findCol(headers, ['count', 'step_count', 'steps']);
    const distIdx = findCol(headers, ['distance']);
    const calIdx = findCol(headers, ['calorie', 'calories']);
    const sourceTypeIdx = findCol(headers, ['source_type']);

    // Prefer Samsung Health merged source_type (-2) when available, else max daily count
    const bestPerDay = new Map<
      string,
      { steps: number; distance?: number; calories?: number; isMerged: boolean }
    >();

    for (let i = headerIndex + 1; i < lines.length; i++) {
      const cols = splitCsvLine(lines[i]);
      const dateKey = normalizeDateKey(cols[dateIdx]);
      const steps = parseNumber(cols[countIdx]);
      if (!dateKey || steps === null || steps < 0) continue;

      const sourceType = sourceTypeIdx >= 0 ? parseNumber(cols[sourceTypeIdx]) : null;
      const isMerged = sourceType === -2;
      const dist = distIdx >= 0 ? parseNumber(cols[distIdx]) ?? undefined : undefined;
      const cal = calIdx >= 0 ? parseNumber(cols[calIdx]) ?? undefined : undefined;

      const existing = bestPerDay.get(dateKey);
      if (
        !existing ||
        (isMerged && !existing.isMerged) ||
        (isMerged === existing.isMerged && steps > existing.steps)
      ) {
        bestPerDay.set(dateKey, {
          steps: Math.round(steps),
          distance: dist !== undefined ? Math.round(dist) : undefined,
          calories: cal !== undefined ? Math.round(cal) : undefined,
          isMerged,
        });
      }
    }

    if (bestPerDay.size > 0) {
      detectedFiles.push(`${fileName} (Steps · ${bestPerDay.size} days)`);
      bestPerDay.forEach((val, dateKey) => {
        const prev = map.get(dateKey) ?? { date: dateKey, sourceLabel: 'Samsung Health CSV' };
        map.set(dateKey, {
          ...prev,
          steps: val.steps,
          distanceMeters: val.distance ?? prev.distanceMeters,
          calories: val.calories ?? prev.calories,
        });
      });
      return;
    }
  }

  // 2) Try Samsung Health Water Intake CSV
  const waterHeader = findHeaderRow(lines, [
    ['start_time', 'create_time', 'day_time', 'date'],
    ['amount', 'water_ml', 'water', 'volume'],
  ]);

  if (waterHeader) {
    const { headerIndex, headers } = waterHeader;
    const dateIdx = findCol(headers, ['start_time', 'create_time', 'day_time', 'date']);
    const amountIdx = findCol(headers, ['amount', 'water_ml', 'water', 'volume']);

    const totalsPerDay = new Map<string, number>();

    for (let i = headerIndex + 1; i < lines.length; i++) {
      const cols = splitCsvLine(lines[i]);
      const dateKey = normalizeDateKey(cols[dateIdx]);
      const amount = parseNumber(cols[amountIdx]);
      if (!dateKey || amount === null || amount <= 0) continue;

      // Samsung Health stores water intake in mL (e.g., 250). If value is tiny (< 10), treat as liters.
      const ml = amount < 10 ? amount * 1000 : amount;
      totalsPerDay.set(dateKey, (totalsPerDay.get(dateKey) ?? 0) + ml);
    }

    if (totalsPerDay.size > 0) {
      detectedFiles.push(`${fileName} (Water · ${totalsPerDay.size} days)`);
      totalsPerDay.forEach((ml, dateKey) => {
        const prev = map.get(dateKey) ?? { date: dateKey, sourceLabel: 'Samsung Health CSV' };
        map.set(dateKey, {
          ...prev,
          waterMl: Math.round(ml),
        });
      });
      return;
    }
  }

  warnings.push(
    `Could not recognize steps or water columns in "${fileName}". Expected Samsung Health step_daily_trend or water_intake CSV.`,
  );
}

export function parseHealthJson(
  rawJson: string,
  sourceName = 'Health Connect JSON',
): SamsungHealthParseResult {
  const warnings: string[] = [];
  const detectedFiles: string[] = [];
  const map = new Map<string, SamsungHealthDaySummary>();

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      days: [],
      detectedFiles: [],
      warnings: ['Invalid JSON format. Check brackets and quotes and try again.'],
    };
  }

  const todayKey = new Date().toISOString().slice(0, 10);
  const records: Record<string, unknown>[] = Array.isArray(parsed)
    ? (parsed as Record<string, unknown>[])
    : typeof parsed === 'object' && parsed !== null
      ? Array.isArray((parsed as Record<string, unknown>).days)
        ? ((parsed as Record<string, unknown>).days as Record<string, unknown>[])
        : Array.isArray((parsed as Record<string, unknown>).records)
          ? ((parsed as Record<string, unknown>).records as Record<string, unknown>[])
          : [parsed as Record<string, unknown>]
      : [];

  for (const rec of records) {
    if (!rec || typeof rec !== 'object') continue;
    const dateKey =
      normalizeDateKey(
        (rec.date ?? rec.day ?? rec.day_time ?? rec.startTime ?? rec.timestamp) as
          | string
          | number
          | undefined,
      ) ?? todayKey;

    const stepsRaw = rec.steps ?? rec.stepCount ?? rec.stepsCurrent ?? rec.count;
    const waterMlRaw = rec.waterMl ?? rec.water_ml ?? rec.hydrationMl ?? rec.waterMilliliters;
    const waterCupsRaw = rec.waterCups ?? rec.water_cups ?? rec.cups;
    const distRaw = rec.distanceMeters ?? rec.distance;
    const calRaw = rec.calories ?? rec.calorie;

    const steps = parseNumber(stepsRaw as string | number | undefined);
    const waterMl =
      parseNumber(waterMlRaw as string | number | undefined) ??
      (parseNumber(waterCupsRaw as string | number | undefined) !== null
        ? (parseNumber(waterCupsRaw as string | number | undefined) as number) * 250
        : null);
    const dist = parseNumber(distRaw as string | number | undefined);
    const cal = parseNumber(calRaw as string | number | undefined);

    if (steps === null && waterMl === null) continue;

    const prev = map.get(dateKey) ?? { date: dateKey, sourceLabel: sourceName };
    map.set(dateKey, {
      ...prev,
      steps: steps !== null ? Math.round(Math.max(0, steps)) : prev.steps,
      waterMl: waterMl !== null ? Math.round(Math.max(0, waterMl)) : prev.waterMl,
      distanceMeters: dist !== null ? Math.round(Math.max(0, dist)) : prev.distanceMeters,
      calories: cal !== null ? Math.round(Math.max(0, cal)) : prev.calories,
    });
  }

  const days = Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
  if (days.length > 0) {
    detectedFiles.push(`${sourceName} (${days.length} ${days.length === 1 ? 'day' : 'days'})`);
  } else {
    warnings.push('No steps or water fields found in JSON payload.');
  }

  return { days, detectedFiles, warnings };
}

export async function parseSamsungHealthFiles(files: FileList | File[]): Promise<SamsungHealthParseResult> {
  const map = new Map<string, SamsungHealthDaySummary>();
  const detectedFiles: string[] = [];
  const warnings: string[] = [];

  const fileArray = Array.from(files);
  for (const file of fileArray) {
    const text = await file.text();
    if (file.name.toLowerCase().endsWith('.json') || text.trim().startsWith('{') || text.trim().startsWith('[')) {
      const jsonRes = parseHealthJson(text, file.name);
      detectedFiles.push(...jsonRes.detectedFiles);
      warnings.push(...jsonRes.warnings);
      jsonRes.days.forEach((d) => {
        const prev = map.get(d.date);
        map.set(d.date, {
          date: d.date,
          steps: d.steps ?? prev?.steps,
          waterMl: d.waterMl ?? prev?.waterMl,
          distanceMeters: d.distanceMeters ?? prev?.distanceMeters,
          calories: d.calories ?? prev?.calories,
          sourceLabel: d.sourceLabel,
        });
      });
    } else {
      parseSamsungHealthCsv(file.name, text, map, detectedFiles, warnings);
    }
  }

  const days = Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
  return { days, detectedFiles, warnings };
}
