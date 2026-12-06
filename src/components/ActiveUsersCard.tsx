"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { Activity, BarChart3, Minus, TrendingDown, TrendingUp, Users } from "lucide-react";
import { useAdminAuth } from "@/components/AdminAuthProvider";
import {
  ActiveUsersHistoryPoint,
  ActiveUsersRange,
  ActiveUsersSnapshot,
  AdminApiError,
  getActiveUsers,
  getActiveUsersHistory,
  MessageThread,
  Order,
} from "@/lib/admin-api";
import { subscribeRealtime } from "@/lib/realtime-events";

type ActiveUsersCardProps = {
  orders?: Order[];
  threads?: MessageThread[];
};

const PRESENCE_PEAKS_STORAGE_KEY = "elegan_admin_presence_daily_peaks_v1";
const PRESENCE_HOURLY_PEAKS_STORAGE_KEY = "elegan_admin_presence_hourly_peaks_v1";
const MAX_STORED_DAYS = 730;
const MAX_STORED_HOURS = 2160;

const MONTH_OPTIONS = [
  { value: 0, label: "Enero" },
  { value: 1, label: "Febrero" },
  { value: 2, label: "Marzo" },
  { value: 3, label: "Abril" },
  { value: 4, label: "Mayo" },
  { value: 5, label: "Junio" },
  { value: 6, label: "Julio" },
  { value: 7, label: "Agosto" },
  { value: 8, label: "Septiembre" },
  { value: 9, label: "Octubre" },
  { value: 10, label: "Noviembre" },
  { value: 11, label: "Diciembre" },
];

const QUICK_RANGE_OPTIONS: Array<{
  value: "7d" | "15d" | "30d";
  label: string;
  comparisonLabel: string;
  unitLabel: string;
}> = [
  {
    value: "7d",
    label: "7 días",
    comparisonLabel: "Últimos 7 días vs. 7 días anteriores",
    unitLabel: "día",
  },
  {
    value: "15d",
    label: "15 días",
    comparisonLabel: "Últimos 15 días vs. 15 días anteriores",
    unitLabel: "día",
  },
  {
    value: "30d",
    label: "30 días",
    comparisonLabel: "Últimos 30 días vs. 30 días anteriores",
    unitLabel: "día",
  },
];

function toDayKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function toHourKey(date: Date): string {
  const hour = String(date.getHours()).padStart(2, "0");
  return `${toDayKey(date)}T${hour}`;
}

function formatHourLabel(hour: number): string {
  return `${String(hour).padStart(2, "0")}:00`;
}

function toMonthKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

function parseSafeDate(raw?: string): Date | null {
  if (!raw) return null;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function addDays(base: Date, delta: number): Date {
  const next = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  next.setDate(next.getDate() + delta);
  return next;
}

function addMonths(base: Date, delta: number): Date {
  return new Date(base.getFullYear(), base.getMonth() + delta, 1);
}

function formatDayShort(date: Date): string {
  return date
    .toLocaleDateString("es-DO", { day: "2-digit", month: "short" })
    .replace(".", "");
}

function formatDayFull(date: Date): string {
  return date.toLocaleDateString("es-DO", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatMonthShort(date: Date): string {
  const label = date
    .toLocaleDateString("es-DO", { month: "short" })
    .replace(".", "");
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function formatMonthFull(date: Date): string {
  const label = date.toLocaleDateString("es-DO", {
    month: "long",
    year: "numeric",
  });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function readStoredPresencePeaks(): Record<string, number> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(PRESENCE_PEAKS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return {};
    const sanitized: Record<string, number> = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(key) && typeof value === "number" && Number.isFinite(value) && value >= 0) {
        sanitized[key] = Math.round(value);
      }
    }
    return sanitized;
  } catch {
    return {};
  }
}

function writeStoredPresencePeak(dayKey: string, activeUsers: number): Record<string, number> {
  const current = readStoredPresencePeaks();
  const safeCount = Math.max(0, Math.round(activeUsers));
  const previous = current[dayKey] ?? 0;
  const updated: Record<string, number> = {
    ...current,
    [dayKey]: Math.max(previous, safeCount),
  };

  const keys = Object.keys(updated).sort();
  if (keys.length > MAX_STORED_DAYS) {
    for (const staleKey of keys.slice(0, keys.length - MAX_STORED_DAYS)) {
      delete updated[staleKey];
    }
  }

  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(PRESENCE_PEAKS_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage quota restrictions
    }
  }

  return updated;
}

function readStoredHourlyPeaks(): Record<string, number> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(PRESENCE_HOURLY_PEAKS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return {};
    const sanitized: Record<string, number> = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (
        /^\d{4}-\d{2}-\d{2}T\d{2}$/.test(key) &&
        typeof value === "number" &&
        Number.isFinite(value) &&
        value >= 0
      ) {
        sanitized[key] = Math.round(value);
      }
    }
    return sanitized;
  } catch {
    return {};
  }
}

function writeStoredHourlyPeak(hourKey: string, activeUsers: number): Record<string, number> {
  const current = readStoredHourlyPeaks();
  const safeCount = Math.max(0, Math.round(activeUsers));
  const previous = current[hourKey] ?? 0;
  const updated: Record<string, number> = {
    ...current,
    [hourKey]: Math.max(previous, safeCount),
  };

  const keys = Object.keys(updated).sort();
  if (keys.length > MAX_STORED_HOURS) {
    for (const staleKey of keys.slice(0, keys.length - MAX_STORED_HOURS)) {
      delete updated[staleKey];
    }
  }

  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(PRESENCE_HOURLY_PEAKS_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage quota restrictions
    }
  }

  return updated;
}

function getOrderUserKey(order: Order): string {
  const userId = typeof order.userId === "string" ? order.userId.trim() : "";
  if (userId) return `u:${userId}`;
  const email = typeof order.customerEmail === "string" ? order.customerEmail.trim().toLowerCase() : "";
  if (email) return `e:${email}`;
  const phone = typeof order.customerPhone === "string" ? order.customerPhone.trim() : "";
  if (phone) return `p:${phone}`;
  const name = typeof order.customerName === "string" ? order.customerName.trim().toLowerCase() : "";
  if (name) return `n:${name}`;
  return `o:${order.id}`;
}

function isAdminAuthoredMessage(msg: MessageThread["messages"][number]): boolean {
  if (msg.fromAdmin || msg.isAdmin) return true;
  const sender = String(msg.sender ?? msg.senderRole ?? "").trim().toLowerCase();
  return sender === "admin" || sender === "staff" || sender === "support";
}

function buildFallbackComparisonSeries(
  range: ActiveUsersRange,
  orders: Order[],
  threads: MessageThread[],
  dailyPeaks: Record<string, number>,
  hourlyPeaks: Record<string, number>,
  liveSnapshot: ActiveUsersSnapshot | null,
  selectedYear: number,
  selectedMonth: number,
  selectedDay: number
): ActiveUsersHistoryPoint[] {
  const now = liveSnapshot?.measuredAt ? parseSafeDate(liveSnapshot.measuredAt) ?? new Date() : new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayKey = toDayKey(today);
  const currentHourKey = toHourKey(now);

  const usersByHour = new Map<string, Set<string>>();
  const usersByDay = new Map<string, Set<string>>();
  const usersByMonth = new Map<string, Set<string>>();

  const registerActivity = (date: Date | null, userKey: string) => {
    if (!date || !userKey) return;
    const hKey = toHourKey(date);
    const dKey = toDayKey(date);
    const mKey = toMonthKey(date);

    let hourSet = usersByHour.get(hKey);
    if (!hourSet) {
      hourSet = new Set<string>();
      usersByHour.set(hKey, hourSet);
    }
    hourSet.add(userKey);

    let daySet = usersByDay.get(dKey);
    if (!daySet) {
      daySet = new Set<string>();
      usersByDay.set(dKey, daySet);
    }
    daySet.add(userKey);

    let monthSet = usersByMonth.get(mKey);
    if (!monthSet) {
      monthSet = new Set<string>();
      usersByMonth.set(mKey, monthSet);
    }
    monthSet.add(userKey);
  };

  for (const order of orders) {
    const dt = parseSafeDate(order.createdAt ?? order.updatedAt);
    registerActivity(dt, getOrderUserKey(order));
  }

  for (const thread of threads) {
    const userKey = thread.userId?.trim()
      ? `u:${thread.userId.trim()}`
      : thread.userEmail?.trim()
        ? `e:${thread.userEmail.trim().toLowerCase()}`
        : "";
    if (!userKey) continue;

    if (Array.isArray(thread.messages) && thread.messages.length > 0) {
      for (const msg of thread.messages) {
        if (isAdminAuthoredMessage(msg)) continue;
        registerActivity(parseSafeDate(msg.createdAt ?? msg.timestamp), userKey);
      }
    } else if (thread.lastAt) {
      registerActivity(parseSafeDate(thread.lastAt), userKey);
    }
  }

  const peakByMonth = new Map<string, number>();
  for (const [dayKey, peak] of Object.entries(dailyPeaks)) {
    const monthKey = dayKey.slice(0, 7);
    peakByMonth.set(monthKey, Math.max(peakByMonth.get(monthKey) ?? 0, peak));
  }
  if (liveSnapshot) {
    const currentMonthKey = toMonthKey(today);
    peakByMonth.set(
      currentMonthKey,
      Math.max(peakByMonth.get(currentMonthKey) ?? 0, liveSnapshot.activeUsers)
    );
  }

  const getHourCount = (date: Date, hour: number): number => {
    const key = `${toDayKey(date)}T${String(hour).padStart(2, "0")}`;
    const activityUsers = usersByHour.get(key)?.size ?? 0;
    const recordedPeak = hourlyPeaks[key] ?? 0;
    const liveHour = key === currentHourKey ? (liveSnapshot?.activeUsers ?? 0) : 0;
    return Math.max(activityUsers, recordedPeak, liveHour);
  };

  const getDayCount = (date: Date): number => {
    const key = toDayKey(date);
    const activityUsers = usersByDay.get(key)?.size ?? 0;
    const recordedPeak = dailyPeaks[key] ?? 0;
    const liveToday = key === todayKey ? (liveSnapshot?.activeUsers ?? 0) : 0;
    return Math.max(activityUsers, recordedPeak, liveToday);
  };

  const getMonthCount = (date: Date): number => {
    const key = toMonthKey(date);
    const activityUsers = usersByMonth.get(key)?.size ?? 0;
    const peak = peakByMonth.get(key) ?? 0;
    return Math.max(activityUsers, peak);
  };

  if (range === "day") {
    const maxDayInMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();
    const safeDay = Math.min(Math.max(1, selectedDay), maxDayInMonth);
    const selectedDate = new Date(selectedYear, selectedMonth, safeDay);
    const previousDate = addDays(selectedDate, -1);
    const isToday = toDayKey(selectedDate) === todayKey;
    const maxHour = isToday ? now.getHours() : 23;
    const selectedDateFull = formatDayFull(selectedDate);
    const previousDateFull = formatDayFull(previousDate);

    const points: ActiveUsersHistoryPoint[] = [];
    for (let hour = 0; hour <= maxHour; hour++) {
      const hourLabel = formatHourLabel(hour);
      points.push({
        label: hourLabel,
        current: getHourCount(selectedDate, hour),
        previous: getHourCount(previousDate, hour),
        currentDetail: `${selectedDateFull} · ${hourLabel}`,
        previousDetail: `${previousDateFull} · ${hourLabel}`,
      });
    }

    return points;
  }

  if (range === "7d" || range === "15d" || range === "30d") {
    const totalDays = range === "7d" ? 7 : range === "15d" ? 15 : 30;
    const points: ActiveUsersHistoryPoint[] = [];

    for (let i = totalDays - 1; i >= 0; i--) {
      const currentDate = addDays(today, -i);
      const previousDate = addDays(currentDate, -totalDays);
      points.push({
        label: formatDayShort(currentDate),
        current: getDayCount(currentDate),
        previous: getDayCount(previousDate),
        currentDetail: formatDayFull(currentDate),
        previousDetail: formatDayFull(previousDate),
      });
    }

    return points;
  }

  if (range === "months") {
    const selectedStart = new Date(selectedYear, selectedMonth, 1);
    const previousStart = addMonths(selectedStart, -1);
    const daysInSelectedMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();
    const daysInPreviousMonth = new Date(
      previousStart.getFullYear(),
      previousStart.getMonth() + 1,
      0
    ).getDate();
    const isCurrentMonth =
      selectedYear === today.getFullYear() && selectedMonth === today.getMonth();
    const daysToRender = isCurrentMonth
      ? Math.min(daysInSelectedMonth, Math.max(1, today.getDate()))
      : daysInSelectedMonth;

    const points: ActiveUsersHistoryPoint[] = [];
    for (let day = 1; day <= daysToRender; day++) {
      const currentDate = new Date(selectedYear, selectedMonth, day);
      const hasEquivalentPrevDay = day <= daysInPreviousMonth;
      const previousDate = hasEquivalentPrevDay
        ? new Date(previousStart.getFullYear(), previousStart.getMonth(), day)
        : null;

      points.push({
        label: formatDayShort(currentDate),
        current: getDayCount(currentDate),
        previous: previousDate ? getDayCount(previousDate) : 0,
        currentDetail: formatDayFull(currentDate),
        previousDetail: previousDate
          ? formatDayFull(previousDate)
          : `Sin día ${day} en ${formatMonthFull(previousStart).toLowerCase()}`,
      });
    }

    return points;
  }

  const isCurrentYear = selectedYear === today.getFullYear();
  const monthsToRender = isCurrentYear ? today.getMonth() + 1 : 12;
  const points: ActiveUsersHistoryPoint[] = [];

  for (let monthIndex = 0; monthIndex < monthsToRender; monthIndex++) {
    const currentMonth = new Date(selectedYear, monthIndex, 1);
    const previousMonth = new Date(selectedYear - 1, monthIndex, 1);
    points.push({
      label: formatMonthShort(currentMonth),
      current: getMonthCount(currentMonth),
      previous: getMonthCount(previousMonth),
      currentDetail: formatMonthFull(currentMonth),
      previousDetail: formatMonthFull(previousMonth),
    });
  }

  return points;
}

function buildSmoothPath(coords: Array<{ x: number; y: number }>, minY: number, maxY: number): string {
  if (coords.length === 0) return "";
  if (coords.length === 1) return `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;

  const clampY = (y: number) => Math.max(minY, Math.min(maxY, y));
  let path = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;

  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[Math.max(0, i - 1)];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[Math.min(coords.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = clampY(p1.y + (p2.y - p0.y) / 6);
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = clampY(p2.y - (p3.y - p1.y) / 6);

    path += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }

  return path;
}

function computeNiceYMax(maxVal: number): number {
  if (maxVal <= 4) return 4;
  const magnitude = Math.pow(10, Math.floor(Math.log10(maxVal)));
  const normalized = maxVal / magnitude;
  let step: number;
  if (normalized <= 1.2) step = 1.2;
  else if (normalized <= 1.6) step = 1.6;
  else if (normalized <= 2) step = 2;
  else if (normalized <= 4) step = 4;
  else if (normalized <= 6) step = 6;
  else if (normalized <= 8) step = 8;
  else step = 10;
  return Math.max(4, Math.ceil((step * magnitude) / 4) * 4);
}

export function ActiveUsersCard({ orders = [], threads = [] }: ActiveUsersCardProps) {
  const { token, handleUnauthorized } = useAdminAuth();
  const gradientId = useId().replace(/:/g, "");
  const [snapshot, setSnapshot] = useState<ActiveUsersSnapshot | null>(null);
  const [error, setError] = useState("");
  const nowInitial = new Date();
  const [selectedRange, setSelectedRange] = useState<ActiveUsersRange>("7d");
  const [selectedYear, setSelectedYear] = useState<number>(() => nowInitial.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(() => nowInitial.getMonth());
  const [selectedDay, setSelectedDay] = useState<number>(() => nowInitial.getDate());
  const [remotePoints, setRemotePoints] = useState<ActiveUsersHistoryPoint[] | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [dailyPeaks, setDailyPeaks] = useState<Record<string, number>>(() =>
    readStoredPresencePeaks()
  );
  const [hourlyPeaks, setHourlyPeaks] = useState<Record<string, number>>(() =>
    readStoredHourlyPeaks()
  );
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const requestInFlight = useRef(false);
  const historyEndpointUnsupported = useRef(false);

  const daysInSelectedMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();
  const clampedSelectedDay = Math.min(Math.max(1, selectedDay), daysInSelectedMonth);
  const selectedMonthKey = `${selectedYear}-${String(selectedMonth + 1).padStart(2, "0")}`;
  const selectedDayKey = `${selectedMonthKey}-${String(clampedSelectedDay).padStart(2, "0")}`;

  const availableYears = useMemo(() => {
    const referenceDate = snapshot?.measuredAt
      ? parseSafeDate(snapshot.measuredAt) ?? new Date()
      : new Date();
    const currentYear = referenceDate.getFullYear();
    let minYear = currentYear - 2;

    for (const order of orders) {
      const dt = parseSafeDate(order.createdAt ?? order.updatedAt);
      if (dt && dt.getFullYear() < minYear) minYear = dt.getFullYear();
    }
    for (const thread of threads) {
      const dt = parseSafeDate(thread.lastAt);
      if (dt && dt.getFullYear() < minYear) minYear = dt.getFullYear();
      if (Array.isArray(thread.messages)) {
        for (const msg of thread.messages) {
          const msgDate = parseSafeDate(msg.createdAt ?? msg.timestamp);
          if (msgDate && msgDate.getFullYear() < minYear) minYear = msgDate.getFullYear();
        }
      }
    }
    for (const dayKey of Object.keys(dailyPeaks)) {
      const yr = Number(dayKey.slice(0, 4));
      if (Number.isFinite(yr) && yr < minYear) minYear = yr;
    }

    const years: number[] = [];
    for (let yr = currentYear; yr >= minYear; yr--) {
      years.push(yr);
    }
    return years;
  }, [orders, threads, dailyPeaks, snapshot]);

  const refresh = useCallback(async () => {
    if (!token || requestInFlight.current) return;
    requestInFlight.current = true;
    try {
      const result = await getActiveUsers(token, handleUnauthorized);
      setSnapshot(result);
      setError("");
      const measuredDate = parseSafeDate(result.measuredAt) ?? new Date();
      setDailyPeaks(writeStoredPresencePeak(toDayKey(measuredDate), result.activeUsers));
      setHourlyPeaks(writeStoredHourlyPeak(toHourKey(measuredDate), result.activeUsers));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo actualizar.");
    } finally {
      requestInFlight.current = false;
    }
  }, [token, handleUnauthorized]);

  useEffect(() => {
    void refresh();
    const unsubscribe = subscribeRealtime(["user_presence"], () => {
      if (document.visibilityState === "visible") void refresh();
    });
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 15000);
    return () => {
      unsubscribe();
      window.clearInterval(timer);
    };
  }, [refresh]);

  useEffect(() => {
    if (!token || historyEndpointUnsupported.current) {
      setRemotePoints(null);
      return;
    }

    let cancelled = false;
    setHistoryLoading(true);
    const historyOptions =
      selectedRange === "day"
        ? { day: selectedDayKey }
        : selectedRange === "months"
          ? { month: selectedMonthKey }
          : selectedRange === "year"
            ? { year: String(selectedYear) }
            : undefined;
    void getActiveUsersHistory(
      token,
      selectedRange,
      historyOptions,
      handleUnauthorized
    )
      .then((response) => {
        if (cancelled) return;
        if (Array.isArray(response?.points) && response.points.length > 0) {
          setRemotePoints(response.points);
        } else {
          setRemotePoints(null);
        }
      })
      .catch((cause) => {
        if (cancelled) return;
        if (
          cause instanceof AdminApiError &&
          (cause.status === 404 || cause.status === 405 || cause.status === 501)
        ) {
          historyEndpointUnsupported.current = true;
        }
        setRemotePoints(null);
      })
      .finally(() => {
        if (!cancelled) setHistoryLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token, selectedRange, selectedDayKey, selectedMonthKey, selectedYear, handleUnauthorized]);

  const fallbackPoints = useMemo(
    () =>
      buildFallbackComparisonSeries(
        selectedRange,
        orders,
        threads,
        dailyPeaks,
        hourlyPeaks,
        snapshot,
        selectedYear,
        selectedMonth,
        clampedSelectedDay
      ),
    [
      selectedRange,
      orders,
      threads,
      dailyPeaks,
      hourlyPeaks,
      snapshot,
      selectedYear,
      selectedMonth,
      clampedSelectedDay,
    ]
  );

  const chartPoints = remotePoints && remotePoints.length > 0 ? remotePoints : fallbackPoints;
  const usingRemotePresenceHistory = Boolean(remotePoints && remotePoints.length > 0);

  const unitLabel =
    selectedRange === "day" ? "hora" : selectedRange === "year" ? "mes" : "día";

  const comparisonSubtitle = useMemo(() => {
    const quickOption = QUICK_RANGE_OPTIONS.find((item) => item.value === selectedRange);
    if (quickOption) return quickOption.comparisonLabel;

    const nowRef = snapshot?.measuredAt
      ? parseSafeDate(snapshot.measuredAt) ?? new Date()
      : new Date();

    if (selectedRange === "day") {
      const chosenDate = new Date(selectedYear, selectedMonth, clampedSelectedDay);
      const prevDate = addDays(chosenDate, -1);
      const isToday = toDayKey(chosenDate) === toDayKey(nowRef);
      const chosenLabel = formatDayFull(chosenDate);
      const prevLabel = formatDayFull(prevDate);
      if (isToday) {
        return `${chosenLabel} (00:00–${formatHourLabel(nowRef.getHours())}) vs. ${prevLabel}`;
      }
      return `${chosenLabel} (por hora) vs. ${prevLabel}`;
    }

    if (selectedRange === "months") {
      const chosenDate = new Date(selectedYear, selectedMonth, 1);
      const prevDate = addMonths(chosenDate, -1);
      const isCurrentMonth =
        selectedYear === nowRef.getFullYear() && selectedMonth === nowRef.getMonth();
      const chosenLabel = formatMonthFull(chosenDate);
      const prevLabel = formatMonthFull(prevDate);
      if (isCurrentMonth) {
        return `${chosenLabel} (1–${nowRef.getDate()}) vs. ${prevLabel}`;
      }
      return `${chosenLabel} vs. ${prevLabel}`;
    }

    const isCurrentYear = selectedYear === nowRef.getFullYear();
    if (isCurrentYear && nowRef.getMonth() < 11) {
      const endMonthLabel = formatMonthShort(new Date(selectedYear, nowRef.getMonth(), 1));
      return `Año ${selectedYear} (Ene–${endMonthLabel}) vs. ${selectedYear - 1}`;
    }
    return `Año ${selectedYear} vs. ${selectedYear - 1}`;
  }, [selectedRange, selectedYear, selectedMonth, clampedSelectedDay, snapshot]);

  const stats = useMemo(() => {
    const currentTotal = chartPoints.reduce((acc, point) => acc + point.current, 0);
    const previousTotal = chartPoints.reduce((acc, point) => acc + point.previous, 0);
    const currentPeak = chartPoints.reduce((acc, point) => Math.max(acc, point.current), 0);
    const previousPeak = chartPoints.reduce((acc, point) => Math.max(acc, point.previous), 0);
    const count = Math.max(1, chartPoints.length);
    const currentAvg = currentTotal / count;
    const previousAvg = previousTotal / count;
    const diff = currentTotal - previousTotal;
    const pctChange =
      previousTotal > 0 ? ((currentTotal - previousTotal) / previousTotal) * 100 : null;

    return {
      currentTotal,
      previousTotal,
      currentPeak,
      previousPeak,
      currentAvg,
      previousAvg,
      diff,
      pctChange,
    };
  }, [chartPoints]);

  const measuredAt = snapshot?.measuredAt
    ? new Date(snapshot.measuredAt).toLocaleTimeString("es-DO", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
    : "Esperando primera lectura";

  // SVG chart geometry
  const svgWidth = 720;
  const svgHeight = 224;
  const padLeft = 40;
  const padRight = 16;
  const padTop = 16;
  const padBottom = 30;
  const plotWidth = svgWidth - padLeft - padRight;
  const plotHeight = svgHeight - padTop - padBottom;

  const maxDataValue = chartPoints.reduce(
    (max, item) => Math.max(max, item.current, item.previous),
    0
  );
  const yMax = computeNiceYMax(maxDataValue);
  const yTicks = [0, yMax * 0.25, yMax * 0.5, yMax * 0.75, yMax];

  const stepX = chartPoints.length > 1 ? plotWidth / (chartPoints.length - 1) : 0;
  const getX = (index: number) =>
    chartPoints.length > 1 ? padLeft + index * stepX : padLeft + plotWidth / 2;
  const getY = (value: number) =>
    padTop + plotHeight - (Math.max(0, value) / yMax) * plotHeight;

  const currentCoords = chartPoints.map((point, index) => ({
    x: getX(index),
    y: getY(point.current),
  }));
  const previousCoords = chartPoints.map((point, index) => ({
    x: getX(index),
    y: getY(point.previous),
  }));

  const currentLinePath = buildSmoothPath(currentCoords, padTop, padTop + plotHeight);
  const previousLinePath = buildSmoothPath(previousCoords, padTop, padTop + plotHeight);
  const currentAreaPath =
    currentCoords.length > 0
      ? `${currentLinePath} L ${currentCoords[currentCoords.length - 1].x.toFixed(1)} ${(padTop + plotHeight).toFixed(1)} L ${currentCoords[0].x.toFixed(1)} ${(padTop + plotHeight).toFixed(1)} Z`
      : "";

  const labelStep =
    chartPoints.length <= 12
      ? 1
      : chartPoints.length <= 15
        ? 2
        : chartPoints.length <= 24
          ? 3
          : 5;

  const activeHoverIndex =
    hoveredIndex !== null && hoveredIndex >= 0 && hoveredIndex < chartPoints.length
      ? hoveredIndex
      : null;
  const hoveredPoint = activeHoverIndex !== null ? chartPoints[activeHoverIndex] : null;
  const hoveredXPercent =
    activeHoverIndex !== null
      ? (getX(activeHoverIndex) / svgWidth) * 100
      : 50;

  const deltaTone =
    stats.diff > 0 ? "status-success" : stats.diff < 0 ? "status-danger" : "status-muted";

  const deltaText =
    stats.pctChange !== null
      ? `${stats.pctChange > 0 ? "+" : ""}${stats.pctChange.toFixed(1)}%`
      : stats.diff > 0
        ? `+${stats.diff.toLocaleString("es-DO")}`
        : "0%";

  return (
    <section className="panel" aria-live="polite" aria-label="Usuarios activos en tiempo real">
      <div className="panel-header">
        <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
          <Activity size={18} aria-hidden="true" />
          <h2>Usuarios activos ahora</h2>
        </div>
        <span className="row-meta">
          <span
            aria-hidden="true"
            style={{
              width: 8,
              height: 8,
              borderRadius: "50%",
              background: error ? "var(--warning)" : "var(--success)",
              display: "inline-block",
            }}
          />
          {error ? "Sin actualizar" : "Actualización en vivo"}
        </span>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 16, paddingTop: 18 }}>
        <Users size={30} aria-hidden="true" />
        <div>
          <div className="kpi-value tabular">
            {snapshot ? snapshot.activeUsers.toLocaleString("es-DO") : "—"}
          </div>
          <div className="kpi-sub">Clientes activos en los últimos 2 minutos</div>
        </div>
      </div>

      <div className="presence-chart-section">
        <div className="presence-chart-head">
          <div>
            <div className="presence-chart-title">
              <BarChart3 size={15} aria-hidden="true" />
              <h3>Comparación de usuarios</h3>
            </div>
            <p className="presence-chart-sub">{comparisonSubtitle}</p>
          </div>
          <div className="presence-chart-controls">
            <div
              className="segmented-control"
              role="tablist"
              aria-label="Rango rápido de comparación de usuarios"
            >
              {QUICK_RANGE_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="tab"
                  aria-selected={selectedRange === option.value}
                  className={`segmented-btn ${selectedRange === option.value ? "is-active" : ""}`}
                  onClick={() => {
                    setSelectedRange(option.value);
                    setHoveredIndex(null);
                  }}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <div className="presence-month-picker" aria-label="Filtrar por día, mes y año">
              <select
                className={`inline-select presence-day-select ${
                  selectedRange === "day" ? "is-active" : ""
                }`}
                aria-label="Día del mes"
                value={
                  selectedRange === "day"
                    ? String(clampedSelectedDay)
                    : selectedRange === "months" || selectedRange === "year"
                      ? "all"
                      : ""
                }
                onChange={(event) => {
                  const nextValue = event.target.value;
                  if (nextValue === "all") {
                    setSelectedRange("months");
                  } else if (nextValue !== "") {
                    const nextDay = Number(nextValue);
                    if (Number.isFinite(nextDay)) {
                      setSelectedDay(nextDay);
                      setSelectedRange("day");
                    }
                  }
                  setHoveredIndex(null);
                }}
              >
                <option value="" disabled hidden>
                  Día
                </option>
                <option value="all">Todos los días</option>
                {Array.from({ length: daysInSelectedMonth }, (_, i) => i + 1).map((day) => (
                  <option key={day} value={String(day)}>
                    Día {day}
                  </option>
                ))}
              </select>
              <select
                className={`inline-select presence-month-select ${
                  selectedRange === "day" ||
                  selectedRange === "months" ||
                  selectedRange === "year"
                    ? "is-active"
                    : ""
                }`}
                aria-label="Mes del año"
                value={
                  selectedRange === "day" || selectedRange === "months"
                    ? String(selectedMonth)
                    : selectedRange === "year"
                      ? "all"
                      : ""
                }
                onChange={(event) => {
                  const nextValue = event.target.value;
                  if (nextValue === "all") {
                    setSelectedRange("year");
                  } else if (nextValue !== "") {
                    setSelectedMonth(Number(nextValue));
                    if (selectedRange !== "day") {
                      setSelectedRange("months");
                    }
                  }
                  setHoveredIndex(null);
                }}
              >
                <option value="" disabled hidden>
                  Mes
                </option>
                <option value="all">Todo el año</option>
                {MONTH_OPTIONS.map((month) => (
                  <option key={month.value} value={String(month.value)}>
                    {month.label}
                  </option>
                ))}
              </select>
              <select
                className={`inline-select presence-year-select ${
                  selectedRange === "day" ||
                  selectedRange === "months" ||
                  selectedRange === "year"
                    ? "is-active"
                    : ""
                }`}
                aria-label="Año"
                value={
                  selectedRange === "day" ||
                  selectedRange === "months" ||
                  selectedRange === "year"
                    ? String(selectedYear)
                    : ""
                }
                onChange={(event) => {
                  const nextYear = Number(event.target.value);
                  if (!Number.isFinite(nextYear)) return;
                  setSelectedYear(nextYear);
                  if (selectedRange !== "day" && selectedRange !== "months") {
                    setSelectedRange("year");
                  }
                  setHoveredIndex(null);
                }}
              >
                <option value="" disabled hidden>
                  Año
                </option>
                {availableYears.map((year) => (
                  <option key={year} value={String(year)}>
                    {year}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="presence-chart-metrics">
          <div className="presence-metric-box">
            <span className="presence-metric-label">Período actual</span>
            <strong className="presence-metric-value tabular">
              {stats.currentTotal.toLocaleString("es-DO")}
            </strong>
            <span className="presence-metric-meta tabular">
              Prom. {stats.currentAvg.toFixed(1)}/{unitLabel} · Pico{" "}
              {stats.currentPeak.toLocaleString("es-DO")}
            </span>
          </div>
          <div className="presence-metric-box">
            <span className="presence-metric-label">Período anterior</span>
            <strong className="presence-metric-value tabular">
              {stats.previousTotal.toLocaleString("es-DO")}
            </strong>
            <span className="presence-metric-meta tabular">
              Prom. {stats.previousAvg.toFixed(1)}/{unitLabel} · Pico{" "}
              {stats.previousPeak.toLocaleString("es-DO")}
            </span>
          </div>
          <div className="presence-metric-box">
            <span className="presence-metric-label">Variación</span>
            <strong className={`presence-metric-value presence-delta tabular ${deltaTone}`}>
              {stats.diff > 0 ? (
                <TrendingUp size={16} aria-hidden="true" />
              ) : stats.diff < 0 ? (
                <TrendingDown size={16} aria-hidden="true" />
              ) : (
                <Minus size={16} aria-hidden="true" />
              )}
              <span>{deltaText}</span>
            </strong>
            <span className="presence-metric-meta tabular">
              {stats.diff === 0
                ? "Sin diferencia entre períodos"
                : `${stats.diff > 0 ? "+" : ""}${stats.diff.toLocaleString("es-DO")} frente al período anterior`}
            </span>
          </div>
        </div>

        <div
          className="presence-chart-canvas"
          onMouseLeave={() => setHoveredIndex(null)}
        >
          {hoveredPoint && activeHoverIndex !== null && (
            <div
              className="presence-chart-tooltip"
              style={{
                left: `${Math.min(82, Math.max(18, hoveredXPercent))}%`,
              }}
            >
              <div className="presence-tooltip-row">
                <span className="presence-legend-swatch is-current" aria-hidden="true" />
                <span className="presence-tooltip-date">
                  {hoveredPoint.currentDetail || hoveredPoint.label}
                </span>
                <strong className="tabular">
                  {hoveredPoint.current.toLocaleString("es-DO")}
                </strong>
              </div>
              <div className="presence-tooltip-row">
                <span className="presence-legend-swatch is-previous" aria-hidden="true" />
                <span className="presence-tooltip-date">
                  {hoveredPoint.previousDetail || "Período anterior"}
                </span>
                <strong className="tabular">
                  {hoveredPoint.previous.toLocaleString("es-DO")}
                </strong>
              </div>
            </div>
          )}

          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            className="presence-chart-svg"
            role="img"
            aria-label={`Gráfico comparativo de usuarios: ${comparisonSubtitle}`}
          >
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--info)" stopOpacity="0.18" />
                <stop offset="100%" stopColor="var(--info)" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {yTicks.map((tick) => {
              const y = getY(tick);
              return (
                <g key={tick}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={svgWidth - padRight}
                    y2={y}
                    stroke="var(--border)"
                    strokeWidth="1"
                    strokeDasharray={tick === 0 ? undefined : "3 4"}
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 4}
                    textAnchor="end"
                    fill="var(--muted)"
                    fontSize="11"
                    className="tabular"
                  >
                    {Math.round(tick).toLocaleString("es-DO")}
                  </text>
                </g>
              );
            })}

            {currentAreaPath && (
              <path d={currentAreaPath} fill={`url(#${gradientId})`} />
            )}

            {previousLinePath && (
              <path
                d={previousLinePath}
                fill="none"
                stroke="#98a2b3"
                strokeWidth="2"
                strokeDasharray="5 4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {currentLinePath && (
              <path
                d={currentLinePath}
                fill="none"
                stroke="var(--info)"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {activeHoverIndex !== null && (
              <line
                x1={getX(activeHoverIndex)}
                y1={padTop}
                x2={getX(activeHoverIndex)}
                y2={padTop + plotHeight}
                stroke="var(--border-strong)"
                strokeWidth="1"
              />
            )}

            {chartPoints.map((point, index) => {
              const cx = getX(index);
              const cyCurrent = getY(point.current);
              const cyPrev = getY(point.previous);
              const isHovered = activeHoverIndex === index;
              const showXLabel =
                index === 0 ||
                index === chartPoints.length - 1 ||
                index % labelStep === 0;
              const hitWidth =
                chartPoints.length > 1 ? Math.max(14, stepX) : plotWidth;

              return (
                <g key={`${point.label}-${index}`}>
                  {(isHovered || chartPoints.length <= 15) && (
                    <circle
                      cx={cx}
                      cy={cyPrev}
                      r={isHovered ? 4.5 : 2.5}
                      fill="var(--surface)"
                      stroke="#98a2b3"
                      strokeWidth={isHovered ? 2 : 1.5}
                    />
                  )}
                  {(isHovered || chartPoints.length <= 15) && (
                    <circle
                      cx={cx}
                      cy={cyCurrent}
                      r={isHovered ? 5 : 3}
                      fill="var(--surface)"
                      stroke="var(--info)"
                      strokeWidth={isHovered ? 2.5 : 2}
                    />
                  )}
                  {showXLabel && (
                    <text
                      x={cx}
                      y={svgHeight - 8}
                      textAnchor={
                        index === 0
                          ? "start"
                          : index === chartPoints.length - 1
                            ? "end"
                            : "middle"
                      }
                      fill={isHovered ? "var(--foreground)" : "var(--muted)"}
                      fontSize="11"
                      fontWeight={isHovered ? 600 : 400}
                    >
                      {point.label}
                    </text>
                  )}
                  <rect
                    x={cx - hitWidth / 2}
                    y={padTop}
                    width={hitWidth}
                    height={plotHeight + padBottom}
                    fill="transparent"
                    style={{ cursor: "pointer" }}
                    onMouseEnter={() => setHoveredIndex(index)}
                    onClick={() => setHoveredIndex(index)}
                  />
                </g>
              );
            })}
          </svg>

          <div className="presence-chart-legend">
            <span className="presence-legend-item">
              <span className="presence-legend-swatch is-current" aria-hidden="true" />
              Período actual
            </span>
            <span className="presence-legend-item">
              <span className="presence-legend-swatch is-previous" aria-hidden="true" />
              Período anterior
            </span>
            {historyLoading && (
              <span className="presence-legend-note">Actualizando serie...</span>
            )}
          </div>
        </div>
      </div>

      <p className="info-note">
        Actualización por eventos WebSocket, con consulta de respaldo cada 15 segundos. Última lectura: {measuredAt}.{" "}
        {usingRemotePresenceHistory
          ? "Histórico cargado desde presencia del servidor."
          : "Comparación basada en actividad real de clientes (órdenes, mensajes y picos de presencia registrados)."}
      </p>
      {error && <p className="message error" role="alert">{error}</p>}
    </section>
  );
}
