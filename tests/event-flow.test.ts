// @vitest-environment jsdom
// 핵심 행동을 화면에서 끝냈을 때 통계 이벤트가 정확한 이름·모양으로 한 번만 나가는지 확인한다(토스 SDK는 흉내).
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const { log, kv, share } = vi.hoisted(() => {
  window.ReactNativeWebView = {};
  window.scrollTo = () => {};
  return { log: vi.fn<(v: unknown) => Promise<void>>(async () => {}), kv: new Map<string, string>(), share: { createLink: vi.fn<(v: unknown) => Promise<string>>(async () => 'https://toss.test/x'), sendMessage: vi.fn<(v: unknown) => Promise<void>>(async () => {}) } };
});
vi.mock('@apps-in-toss/web-framework', () => ({
  Analytics: { log },
  Storage: { getItem: async (k: string) => kv.get(k) ?? null, setItem: async (k: string, v: string) => void kv.set(k, v), removeItem: async (k: string) => void kv.delete(k) },
  Environment: { initialURL: '' },
  Review: { request: Object.assign(async () => {}, { isSupported: () => false }) },
  Share: share,
  getTossShareLink: async () => 'https://toss.test/x',
  share: share.sendMessage,
  graniteEvent: { addEventListener: () => () => {} },
  closeView: async () => {},
}));
const exportPdf = vi.hoisted(() => vi.fn(async () => 'PDF를 저장했어요.'));
vi.mock('../src/services/exporter', async (orig) => ({ ...(await orig<object>()), exportPdf }));

import App from '../src/App';
import { SAMPLE_PROFILE } from '../src/data/sample';
import { go, mount, tap, until } from './ui';

const event = (name: string) => ({ log_name: name, log_type: 'event', params: {} });
/** 지금까지 나간 행동 이벤트(화면 이벤트 제외) */
const events = () => log.mock.calls.map((c) => c[0] as { log_type: string }).filter((e) => e.log_type === 'event');

let unmount = () => {};
// 여러 곳에서 동시에 처음 부르면 흉내 대신 진짜 SDK가 섞이는 일이 있어 먼저 한 번 불러 둔다.
await import('@apps-in-toss/web-framework');
beforeEach(async () => {
  log.mockClear();
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  unmount = await mount(App);
});
afterEach(() => {
  unmount();
  vi.unstubAllGlobals();
});

it('분석을 끝내면 analysis_completed, 공유·PDF 저장은 result_kept', async () => {
  sessionStorage.setItem('ajp.pendingProfile', JSON.stringify({ ...SAMPLE_PROFILE, id: 'mine' }));
  await go('/analyzing');
  const id = await until(() => /#\/r\/([\w-]+)$/.exec(location.hash)?.[1], '결과 화면', 8000);
  expect(events()).toEqual([event('analysis_completed')]);
  await tap('공유하기');
  await until(() => events().length >= 2, '공유 이벤트');
  expect(events()[1]).toEqual(event('result_kept'));

  await go(`/r/${id}/report?pdf=1`);
  await until(() => events().length >= 3, 'PDF 이벤트');
  expect(events()[2]).toEqual(event('result_kept'));
}, 15_000);

it('샘플 결과는 공유·PDF 저장을 해도 result_kept를 보내지 않는다', async () => {
  exportPdf.mockClear();
  share.sendMessage.mockClear();
  await go('/sample');
  await until(() => document.body.textContent?.includes('가상의 프로필'), '샘플 결과');
  await tap('공유하기');
  await until(() => share.sendMessage.mock.calls.length, '샘플 공유');
  await go('/r/sample-report/report?pdf=1');
  await until(() => exportPdf.mock.calls.length, '샘플 PDF');
  expect(events()).toEqual([]);
}, 15_000);
