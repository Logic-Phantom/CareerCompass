/**
 * AI 문장 보강 provider 추상화.
 *  - rules(기본): API 없이 규칙 기반 문장. 항상 동작.
 *  - remote(선택): 사용자가 직접 배포한 무료 프록시(예: Cloudflare Workers Free + Gemini 무료 티어)를
 *    VITE_AI_PROXY_URL 로 지정하고, 설정에서 사용·동의를 모두 켠 경우에만 호출.
 *    API 키는 프록시 서버 환경변수에만 두고 프론트엔드에는 절대 포함하지 않는다.
 *  - 오류·쿼터 초과·미설정 시 자동으로 rules 로 돌아간다. 유료 API 로 fallback 하지 않는다.
 *  - AI 문장은 점수·추천 결과를 바꾸지 않고 설명 문장(narrative)만 대체한다.
 */
import type { CareerReport } from '../domain/models';

export type ProviderId = 'rules' | 'remote';

export interface DeidentifiedPayload {
  roleFamily: string;
  experienceBand: string;
  taskTags: { category: string; share: number; exposure?: number }[];
  topRecommendations: string[];
  goal: string;
}

/** 외부 전송용 비식별 구조 데이터 — 직무명 원문·업무 설명·회사명·이름은 넣지 않는다 */
export function toPayload(report: CareerReport): DeidentifiedPayload {
  const y = report.profileSummary.experienceYears;
  return {
    roleFamily: report.occupationRecommendations[0]?.tags[0] ?? '미분류',
    experienceBand: y < 3 ? '0~2년' : y < 6 ? '3~5년' : y < 10 ? '6~9년' : '10년 이상',
    taskTags: report.taskAssessments.map((t) => ({ category: t.categoryLabel ?? '미분류', share: t.userTimeShare, exposure: t.aiExposureScore })),
    topRecommendations: report.occupationRecommendations.slice(0, 3).map((r) => r.name),
    goal: report.profileSummary.goal,
  };
}

export const proxyUrl = (): string | undefined => {
  const u = import.meta.env.VITE_AI_PROXY_URL as string | undefined;
  return u && /^https:\/\//.test(u) ? u : undefined;
};

export interface EnhanceResult {
  provider: ProviderId;
  narrative?: string;
  fallbackReason?: string;
}

export async function enhanceNarrative(
  report: CareerReport,
  opts: { enabled: boolean; consent: boolean; fetcher?: typeof fetch; url?: string; timeoutMs?: number },
): Promise<EnhanceResult> {
  const url = opts.url ?? proxyUrl();
  if (!opts.enabled) return { provider: 'rules' };
  if (!opts.consent) return { provider: 'rules', fallbackReason: '외부 전송 동의가 없어 규칙 기반으로 생성했습니다.' };
  if (!url) return { provider: 'rules', fallbackReason: 'AI 프록시가 설정되지 않아 규칙 기반으로 생성했습니다.' };
  const f = opts.fetcher ?? fetch;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 12000);
  try {
    const res = await f(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(toPayload(report)),
      signal: ctrl.signal,
    });
    if (!res.ok) return { provider: 'rules', fallbackReason: `AI 응답 오류(${res.status})로 규칙 기반으로 생성했습니다.` };
    const data = (await res.json()) as { narrative?: unknown };
    const text = typeof data.narrative === 'string' ? data.narrative.trim().slice(0, 600) : '';
    if (!text) return { provider: 'rules', fallbackReason: 'AI 응답이 비어 규칙 기반으로 생성했습니다.' };
    return { provider: 'remote', narrative: text };
  } catch {
    return { provider: 'rules', fallbackReason: 'AI 연결에 실패해 규칙 기반으로 생성했습니다.' };
  } finally {
    clearTimeout(timer);
  }
}
