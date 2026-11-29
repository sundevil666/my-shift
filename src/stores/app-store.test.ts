import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { nextTick } from 'vue';
import { createDhlWorkProfile, defaultUserData } from 'src/core/defaults';
import { browserStorage } from 'src/services/storage/storage';
import { migrateUserData } from 'src/services/data-migration';
import { useAppStore } from './app-store';

vi.mock('quasar', () => ({ Dark: { set: vi.fn() } }));

class MemoryStorage {
  private values = new Map<string, string>();
  getItem(key: string) { return this.values.get(key) ?? null; }
  setItem(key: string, value: string) { this.values.set(key, value); }
  removeItem(key: string) { this.values.delete(key); }
}

describe('sidebar shift persistence', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 29, 12));
    vi.stubGlobal('window', {
      setTimeout: globalThis.setTimeout,
      clearTimeout: globalThis.clearTimeout,
      addEventListener: vi.fn(),
    });
    vi.stubGlobal('document', { body: { dataset: {} } });
    vi.stubGlobal('localStorage', new MemoryStorage());
    setActivePinia(createPinia());
  });

  it('writes the selected shift immediately and restores it after reload', async () => {
    const saved = structuredClone(defaultUserData);
    saved.workProfiles = [createDhlWorkProfile()];
    saved.workProfiles[0]!.calendarOverrides.push({
      id: 'week-override',
      type: 'week-shift',
      startDate: '2026-11-23',
      endDate: '2026-11-29',
      shiftId: 'shift-2',
    });
    saved.onboardingCompleted = true;
    browserStorage.save(saved);

    const first = useAppStore();
    await first.initialize();
    first.setCurrentShift('shift-3');
    expect(migrateUserData(browserStorage.load())?.workProfiles[0]?.pattern.sequence[0]).toBe('shift-3');

    await nextTick();
    expect(first.saveStatus).toBe('saved');

    setActivePinia(createPinia());
    const reloaded = useAppStore();
    await reloaded.initialize();
    expect(reloaded.pattern.sequence[0]).toBe('shift-3');
  });
});
