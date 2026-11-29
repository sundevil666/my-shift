import { defineStore } from 'pinia';
import { Dark } from 'quasar';
import { computed, ref, watch } from 'vue';
import { createDhlWorkProfile, defaultUserData } from 'src/core/defaults';
import { resolvedShiftCodeForDate, weekDateRange } from 'src/core/schedule';
import { browserStorage } from 'src/services/storage/storage';
import { loadNativeUpdateBackup } from 'src/services/native-updater';
import { migrateUserData } from 'src/services/data-migration';
import { integrationSession, syncActivity } from 'src/services/integration-account';
import type {
  Locale,
  CalendarOverride,
  ThemeMode,
  TransportMode,
  UserData,
  WorkProfile,
} from 'src/models/app';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

export const useAppStore = defineStore('app', () => {
  const data = ref<UserData>(structuredClone(defaultUserData));
  const initialized = ref(false);
  const saveStatus = ref<SaveStatus>('idle');
  let atmosphereTimer: number | undefined;
  let saveTimer: number | undefined;
  let pendingSave: UserData | undefined;
  let lastSavedJson: string | undefined;
  let initializationPromise: Promise<void> | undefined;
  let syncTimer: number | undefined;
  const activeProfile = computed<WorkProfile>(() => {
    const profile = data.value.workProfiles.find(
      (item) => item.id === data.value.activeWorkProfileId,
    );
    return profile ?? data.value.workProfiles[0] ?? createDhlWorkProfile();
  });
  const shifts = computed(() => activeProfile.value.shifts);
  const pattern = computed(() => activeProfile.value.pattern);

  function initialize(): Promise<void> {
    initializationPromise ??= initializeData();
    return initializationPromise;
  }

  async function initializeData() {
    let saved = browserStorage.load();
    if (!saved) {
      const nativeBackup = await loadNativeUpdateBackup();
      if (nativeBackup) {
        browserStorage.save(nativeBackup);
        saved = nativeBackup;
      }
    }
    const migrated = migrateUserData(saved);
    if (migrated) {
      data.value = migrated;
      data.value.workProfiles.forEach((profile) => {
        const today = localDateKey(new Date());
        profile.calendarOverrides ??= [];
        profile.employmentStartDate ??= today;
        profile.trackingStartDate ??= today;
        profile.transport.alarmEnabled ??= true;
        profile.reminders.shiftStartEnabled ??= true;
        profile.reminders.shiftStartBeforeMinutes ??= 10;
        profile.reminders.firstBreakEnabled ??= true;
        profile.reminders.firstBreakBeforeMinutes ??= 5;
        profile.reminders.shiftEndEnabled ??= true;
        profile.reminders.shiftEndBeforeMinutes ??= 30;
        profile.reminders.arrivalEnabled ??= false;
        profile.reminders.arrivalAfterShiftEndMinutes ??= 35;
        profile.reminders.arrivalMode ??= 'notification';
      });
    }
    applyTheme(data.value.settings.theme);
    applyShiftAtmosphere();
    scheduleAtmosphereRefresh();
    window.addEventListener('pagehide', flushSave);
    initialized.value = true;
  }

  function completeOnboarding(options: {
    transportMode: TransportMode;
    currentShiftId: string;
    busRouteId: string | null;
    busStopId: string | null;
  }) {
    const profile = createDhlWorkProfile();
    profile.transport.mode = options.transportMode;
    profile.transport.busRouteId = options.busRouteId;
    profile.transport.busStopId = options.busStopId;
    rotatePattern(profile, options.currentShiftId);
    data.value.workProfiles = [profile];
    data.value.activeWorkProfileId = profile.id;
    data.value.onboardingCompleted = true;
    applyShiftAtmosphere();
  }

  function setCurrentShift(code: string) {
    const today = new Date();
    const effectiveDate = new Date(today);
    if (today.getDay() === 0 || today.getDay() === 6) {
      effectiveDate.setDate(today.getDate() + (today.getDay() === 0 ? 1 : 2));
    }
    rotatePattern(activeProfile.value, code, effectiveDate);
    const { startDate, endDate } = weekDateRange(effectiveDate);
    activeProfile.value.calendarOverrides = activeProfile.value.calendarOverrides.filter(
      (override) =>
        override.type !== 'week-shift' ||
        override.startDate !== startDate ||
        override.endDate !== endDate,
    );
    applyShiftAtmosphere();
    // A PWA update can reload the page before the debounced watcher writes this change.
    persistNow();
    if (integrationSession()) void syncActivity(snapshotUserData(data.value));
  }

  function setTransportMode(mode: TransportMode) {
    activeProfile.value.transport.mode = mode;
  }

  function setLocale(locale: Locale) {
    data.value.settings.locale = locale;
  }

  function setTheme(theme: ThemeMode) {
    data.value.settings.theme = theme;
    applyTheme(theme);
  }

  function setCalendarMonthsPerRow(value: 1 | 2 | 3 | 4) {
    data.value.settings.calendarMonthsPerRow = value;
  }

  function saveCalendarOverride(override: CalendarOverride) {
    const overrides = activeProfile.value.calendarOverrides;
    const index = overrides.findIndex((item) => item.id === override.id);
    if (index >= 0) overrides[index] = override;
    else overrides.push(override);
    applyShiftAtmosphere();
  }

  function removeCalendarOverride(id: string) {
    activeProfile.value.calendarOverrides = activeProfile.value.calendarOverrides.filter(
      (item) => item.id !== id,
    );
    applyShiftAtmosphere();
  }

  function replaceCalendarOverrides(override: CalendarOverride, replacedOverrideIds: string[]) {
    const replacedIds = new Set(replacedOverrideIds);
    activeProfile.value.calendarOverrides = [
      ...activeProfile.value.calendarOverrides.filter((item) => !replacedIds.has(item.id)),
      override,
    ];
    applyShiftAtmosphere();
  }

  function applyTheme(theme: ThemeMode) {
    Dark.set(theme === 'system' ? 'auto' : theme === 'dark');
  }

  function applyShiftAtmosphere(date = new Date()) {
    const shiftCode = resolvedShiftCodeForDate(
      date,
      activeProfile.value.pattern,
      activeProfile.value.calendarOverrides,
    );
    document.body.dataset.shiftAtmosphere = shiftCode;
  }

  function scheduleAtmosphereRefresh() {
    if (atmosphereTimer) window.clearTimeout(atmosphereTimer);
    const now = new Date();
    const nextDay = new Date(now);
    nextDay.setHours(24, 0, 1, 0);
    atmosphereTimer = window.setTimeout(() => {
      applyShiftAtmosphere();
      scheduleAtmosphereRefresh();
    }, nextDay.getTime() - now.getTime());
  }

  function resetApplication() {
    pendingSave = undefined;
    if (saveTimer) window.clearTimeout(saveTimer);
    browserStorage.clear();
    window.location.reload();
  }

  function importUserData(imported: UserData) {
    data.value = structuredClone(imported);
    const result = browserStorage.save(data.value);
    saveStatus.value = result.ok ? 'saved' : 'error';
    applyTheme(data.value.settings.theme);
    applyShiftAtmosphere();
  }

  function flushSave() {
    if (!pendingSave) return;
    if (saveTimer) window.clearTimeout(saveTimer);
    saveTimer = undefined;
    const result = browserStorage.save(pendingSave);
    if (result.ok) lastSavedJson = JSON.stringify(pendingSave);
    pendingSave = undefined;
    saveStatus.value = result.ok ? 'saved' : 'error';
  }

  function persistNow() {
    if (saveTimer) window.clearTimeout(saveTimer);
    saveTimer = undefined;
    pendingSave = undefined;
    const snapshot = snapshotUserData(data.value);
    const result = browserStorage.save(snapshot);
    if (result.ok) lastSavedJson = JSON.stringify(snapshot);
    saveStatus.value = result.ok ? 'saved' : 'error';
  }

  watch(
    data,
    (value) => {
      if (!initialized.value) return;

      const snapshot = snapshotUserData(value);
      if (JSON.stringify(snapshot) === lastSavedJson) return;
      saveStatus.value = 'saving';
      pendingSave = snapshot;
      if (saveTimer) window.clearTimeout(saveTimer);
      saveTimer = window.setTimeout(flushSave, 250);
      if (integrationSession()) {
        if (syncTimer) window.clearTimeout(syncTimer);
        syncTimer = window.setTimeout(() => void syncActivity(snapshot), 300);
      }
    },
    { deep: true },
  );

  return {
    data,
    activeProfile,
    shifts,
    pattern,
    initialized,
    saveStatus,
    initialize,
    completeOnboarding,
    setCurrentShift,
    setTransportMode,
    setLocale,
    setTheme,
    setCalendarMonthsPerRow,
    saveCalendarOverride,
    removeCalendarOverride,
    replaceCalendarOverrides,
    applyShiftAtmosphere,
    resetApplication,
    importUserData,
  };
});

function snapshotUserData(value: UserData): UserData {
  return JSON.parse(JSON.stringify(value)) as UserData;
}

function rotatePattern(profile: WorkProfile, code: string, date = new Date()) {
  const rotation = ['shift-1', 'shift-3', 'shift-2'];
  const index = rotation.indexOf(code);
  if (index < 0) return;
  profile.pattern.sequence = [...rotation.slice(index), ...rotation.slice(0, index)];
  profile.pattern.startDate = mondayKey(date);
}

function mondayKey(date: Date): string {
  const value = new Date(date);
  const day = value.getDay();
  value.setDate(value.getDate() - (day === 0 ? 6 : day - 1));
  return new Intl.DateTimeFormat('en-CA').format(value);
}

function localDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
