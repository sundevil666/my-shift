import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDhlWorkProfile, defaultUserData } from 'src/core/defaults';
import { syncActivity } from './integration-account';

describe('activity synchronization', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sends newer shift selections after earlier requests finish', async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => JSON.stringify({ accessToken: 'test-token' }),
    });
    let finishFirst!: (response: { ok: boolean; status: number }) => void;
    const firstResponse = new Promise<{ ok: boolean; status: number }>((resolve) => {
      finishFirst = resolve;
    });
    const fetchMock = vi.fn()
      .mockImplementationOnce(() => firstResponse)
      .mockResolvedValueOnce({ ok: true, status: 200 });
    vi.stubGlobal('fetch', fetchMock);

    const oldData = structuredClone(defaultUserData);
    const profile = createDhlWorkProfile();
    profile.pattern.sequence = ['shift-2'];
    oldData.workProfiles = [profile];
    const newData = structuredClone(oldData);
    newData.workProfiles[0]!.pattern.sequence = ['shift-3'];

    const oldSync = syncActivity(oldData);
    const newSync = syncActivity(newData);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    finishFirst({ ok: true, status: 200 });
    await Promise.all([oldSync, newSync]);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const latestPayload = JSON.parse(fetchMock.mock.calls[1]![1].body as string) as {
      selectedShift: { id: string };
    };
    expect(latestPayload.selectedShift.id).toBe('shift-3');
  });
});
