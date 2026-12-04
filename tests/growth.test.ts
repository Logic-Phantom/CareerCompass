import { afterEach, describe, expect, it, vi } from 'vitest';

const log = vi.fn();
vi.mock('@apps-in-toss/web-framework', () => ({ Analytics: { log } }));

import { logEvent } from '../src/services/platform';
import { maybeRequestReview, REVIEW_GAP_MS, REVIEW_MAX } from '../src/services/review';

const memoryStore = () => {
  const m = new Map<string, string>();
  return { get: async (k: string) => m.get(k) ?? null, set: async (k: string, v: string) => void m.set(k, v) };
};

afterEach(() => {
  delete window.ReactNativeWebView;
  log.mockReset();
});

describe('logEvent', () => {
  it('토스 밖에서는 보내지 않는다', async () => {
    await logEvent('result_kept');
    expect(log).not.toHaveBeenCalled();
  });
  it('토스 안에서는 이름만 보내고 실패해도 번지지 않는다', async () => {
    window.ReactNativeWebView = {};
    log.mockRejectedValueOnce(new Error('fail'));
    await expect(logEvent('result_kept')).resolves.toBeUndefined();
    expect(log).toHaveBeenCalledWith({ log_name: 'result_kept', log_type: 'event', params: {} });
  });
});

describe('리뷰 요청 제한', () => {
  const api = () => ({ supported: vi.fn(async () => true), request: vi.fn(async () => {}) });
  const T0 = 1_800_000_000_000;

  it('7일 안에는 다시 묻지 않고, 최대 3번까지만 묻는다', async () => {
    const kv = memoryStore();
    const a = api();
    expect(await maybeRequestReview(kv, T0, a)).toBe(true);
    expect(await maybeRequestReview(kv, T0 + REVIEW_GAP_MS - 1, a)).toBe(false);
    for (let i = 1; i < REVIEW_MAX + 2; i++) await maybeRequestReview(kv, T0 + REVIEW_GAP_MS * i, a);
    expect(a.request).toHaveBeenCalledTimes(REVIEW_MAX);
  });
  it('미지원이면 횟수를 쓰지 않는다', async () => {
    const kv = memoryStore();
    const a = api();
    a.supported.mockResolvedValueOnce(false);
    expect(await maybeRequestReview(kv, T0, a)).toBe(false);
    expect(await maybeRequestReview(kv, T0, a)).toBe(true);
  });
  it('기록을 저장하지 못하면 요청하지 않는다', async () => {
    const a = api();
    expect(await maybeRequestReview({ ...memoryStore(), set: async () => {} }, T0, a)).toBe(false);
    expect(a.request).not.toHaveBeenCalled();
  });
  it('요청 실패가 앱으로 번지지 않는다', async () => {
    const a = api();
    a.request.mockRejectedValueOnce(new Error('fail'));
    await expect(maybeRequestReview(memoryStore(), T0, a)).resolves.toBe(false);
  });
  it('동시에 불러도 한 번만 요청한다', async () => {
    const kv = memoryStore();
    const a = api();
    await Promise.all([maybeRequestReview(kv, T0, a), maybeRequestReview(kv, T0, a)]);
    expect(a.request).toHaveBeenCalledTimes(1);
  });
});
