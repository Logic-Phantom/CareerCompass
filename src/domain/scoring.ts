import type { CareerProfile, CareerTaskInput, Level3, MetricResult, TaskAssessment, TaskCategory } from './models';
import { SCORING_CONFIG as C } from './scoringConfig';
import { TASK_CATEGORIES, TASK_MAP } from '../data/tasks';
import { SOURCE_MAP } from '../data/sources';

const norm = (v: number) => (v - 1) / 4; // 1~5 → 0~1
const round = (v: number) => Math.round(v);
export const clamp = (v: number, min = 0, max = 100) => Math.min(max, Math.max(min, v));

/** 업무 유형 하나의 AI 노출도(0~100). 공개 산식. */
export function categoryExposure(t: TaskCategory): number {
  const automatable = (norm(t.standardization) + norm(t.digitalInfo)) / 2;
  const w = C.exposure.humanWeights;
  const human =
    norm(t.humanJudgment) * w.judgment +
    norm(t.physicalPresence) * w.physical +
    norm(t.socialInteraction) * w.social +
    norm(t.accountability) * w.accountability;
  return round(clamp(100 * automatable * (1 - C.exposure.humanDampening * human)));
}

const lc = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

/** 업무명·설명으로 업무 유형을 자동 분류. 일치하는 키워드가 없으면 undefined(미평가). */
export function classifyTask(input: Pick<CareerTaskInput, 'title' | 'description' | 'categoryId'>): {
  category?: TaskCategory;
  matchedBy: 'user' | 'keyword' | 'none';
} {
  if (input.categoryId && TASK_MAP[input.categoryId]) return { category: TASK_MAP[input.categoryId], matchedBy: 'user' };
  const text = lc(`${input.title} ${input.description ?? ''}`);
  let best: { cat: TaskCategory; hits: number; len: number } | undefined;
  for (const cat of TASK_CATEGORIES) {
    let hits = 0;
    let len = 0;
    for (const k of cat.keywords) {
      if (text.includes(lc(k))) {
        hits += 1;
        len = Math.max(len, k.length);
      }
    }
    if (hits > 0 && (!best || hits > best.hits || (hits === best.hits && len > best.len))) best = { cat, hits, len };
  }
  return best ? { category: best.cat, matchedBy: 'keyword' } : { matchedBy: 'none' };
}

export function levelOf(v: number | undefined): Level3 | 'undetermined' {
  if (v === undefined) return 'undetermined';
  if (v >= C.exposure.highThreshold) return 'high';
  if (v >= C.exposure.mediumThreshold) return 'medium';
  return 'low';
}

export function assessTasks(tasks: CareerTaskInput[]): TaskAssessment[] {
  return tasks.map((t) => {
    const { category, matchedBy } = classifyTask(t);
    if (!category) {
      return {
        taskId: t.id,
        label: t.title,
        description: t.description,
        userTimeShare: t.timeShare,
        matchedBy,
        sourceIds: [],
        confidence: 'low',
        rationale: '업무 유형 라이브러리에서 일치하는 항목을 찾지 못해 미평가로 남겼습니다. 업무 유형을 직접 선택하면 평가됩니다.',
      };
    }
    const score = categoryExposure(category);
    const humanTop = (
      [
        ['사람의 판단', category.humanJudgment],
        ['현장성', category.physicalPresence],
        ['대면 소통', category.socialInteraction],
        ['결과 책임', category.accountability],
      ] as [string, number][]
    )
      .filter(([, v]) => v >= 4)
      .map(([k]) => k);
    const rationale =
      `‘${category.label}’ 유형으로 ${matchedBy === 'user' ? '직접 선택' : '키워드 자동 분류'}되었습니다. ` +
      `표준화 ${category.standardization}/5, 디지털 처리 ${category.digitalInfo}/5` +
      (humanTop.length ? `이며 ${humanTop.join('·')} 요소가 커서 노출도가 일부 낮아졌습니다.` : '로, 사람 중심 요소가 상대적으로 적습니다.');
    return {
      taskId: t.id,
      label: t.title,
      description: t.description,
      userTimeShare: t.timeShare,
      categoryId: category.id,
      categoryLabel: category.label,
      matchedBy,
      aiExposureScore: score,
      humanJudgmentNeed: category.humanJudgment,
      physicalPresenceNeed: category.physicalPresence,
      socialInteractionNeed: category.socialInteraction,
      accountabilityNeed: category.accountability,
      standardizationLevel: category.standardization,
      sourceIds: category.sourceIds,
      confidence: matchedBy === 'user' ? 'medium' : 'low',
      rationale,
    };
  });
}

export function totalShare(tasks: { timeShare: number }[]): number {
  return round(tasks.reduce((s, t) => s + (Number.isFinite(t.timeShare) ? t.timeShare : 0), 0));
}

export function validateShares(tasks: { timeShare: number }[]): { ok: boolean; total: number; message?: string } {
  const total = totalShare(tasks);
  if (tasks.length === 0) return { ok: false, total, message: '업무를 1개 이상 입력해주세요.' };
  if (tasks.some((t) => !Number.isFinite(t.timeShare) || t.timeShare < 0))
    return { ok: false, total, message: '업무 비중은 0 이상의 숫자로 입력해주세요.' };
  if (total !== 100) return { ok: false, total, message: `업무 비중 합계가 ${total}%입니다. 100%로 맞춰주세요.` };
  return { ok: true, total };
}

/** 모든 업무의 비중을 같게 맞춘다(사용자가 비중을 직접 고치기 전까지 자동으로 쓴다). */
export function withEvenShares<T extends { timeShare: number }>(tasks: T[]): T[] {
  const s = evenShares(tasks.length);
  return tasks.map((t, i) => ({ ...t, timeShare: s[i] }));
}

/** 균등 분배 제안 — 합계가 정확히 100이 되도록 나머지를 앞 항목부터 1씩 배분 */
export function evenShares(count: number): number[] {
  if (count <= 0) return [];
  const base = Math.floor(100 / count);
  const rest = 100 - base * count;
  return Array.from({ length: count }, (_, i) => base + (i < rest ? 1 : 0));
}

/**
 * AI 업무 노출도 = Σ(평가된 업무 점수 × 비중) / Σ(평가된 업무 비중).
 * 미평가 업무는 0점·100점으로 보정하지 않고 커버리지로 따로 표시한다.
 */
export function computeExposure(assessments: TaskAssessment[]): MetricResult {
  const evaluated = assessments.filter((a) => a.aiExposureScore !== undefined);
  const evalShare = evaluated.reduce((s, a) => s + a.userTimeShare, 0);
  const allShare = assessments.reduce((s, a) => s + a.userTimeShare, 0) || 1;
  const coverage = round((evalShare / allShare) * 100);
  if (evaluated.length === 0 || evalShare === 0) {
    return {
      label: 'AI 업무 노출도',
      status: 'insufficient-data',
      coverage: 0,
      level: 'undetermined',
      explanation: '평가 가능한 업무가 없어 노출도를 계산하지 않았습니다. 업무 유형을 선택하면 계산됩니다.',
      sourceIds: [],
    };
  }
  const value = round(evaluated.reduce((s, a) => s + (a.aiExposureScore ?? 0) * a.userTimeShare, 0) / evalShare);
  const sourceIds = [...new Set(evaluated.flatMap((a) => a.sourceIds))];
  return {
    value,
    label: 'AI 업무 노출도',
    status: 'estimated',
    coverage,
    confidence: coverage >= 80 ? 'medium' : 'low',
    level: levelOf(value),
    explanation:
      `입력한 업무 중 평가된 ${coverage}% 범위에서 AI가 보조하거나 자동화하기 쉬운 업무의 가중 평균입니다. ` +
      '직업이 사라질 확률이 아닙니다.',
    sourceIds,
  };
}

export function computePressure(assessments: TaskAssessment[], exposure: MetricResult): MetricResult {
  const coverage = exposure.coverage ?? 0;
  if (exposure.value === undefined || coverage < C.exposure.minCoverageForPressure) {
    return {
      label: '업무 재편 압력',
      status: 'insufficient-data',
      level: 'undetermined',
      coverage,
      explanation: `평가 커버리지가 ${C.exposure.minCoverageForPressure}% 미만이라 판단을 유보합니다.`,
      sourceIds: [],
    };
  }
  const evaluated = assessments.filter((a) => a.standardizationLevel !== undefined);
  const share = evaluated.reduce((s, a) => s + a.userTimeShare, 0) || 1;
  const std = evaluated.reduce((s, a) => s + (a.standardizationLevel ?? 0) * a.userTimeShare, 0) / share;
  // 노출도 70% + 표준화 수준 30%
  const idx = exposure.value * 0.7 + norm(std) * 100 * 0.3;
  const level: Level3 = idx >= C.exposure.highThreshold ? 'high' : idx >= C.exposure.mediumThreshold ? 'medium' : 'low';
  return {
    value: round(idx),
    label: '업무 재편 압력',
    status: 'estimated',
    level,
    coverage,
    confidence: 'low',
    explanation: '업무 노출도(70%)와 업무 표준화 수준(30%)을 합쳐, 업무 방식이 바뀔 압력을 낮음·보통·높음으로 나눈 지표입니다.',
    sourceIds: exposure.sourceIds,
  };
}

export function computeEvidence(exposure: MetricResult, sourceIds: string[], now = new Date()): MetricResult {
  const w = C.evidence.weights;
  const coverage = exposure.coverage ?? 0;
  const srcs = sourceIds.map((id) => SOURCE_MAP[id]).filter(Boolean);
  const dated = srcs.filter((s) => s.publishedAt);
  const recency = dated.length
    ? dated.reduce((sum, s) => {
        const years = (now.getTime() - new Date(`${s.publishedAt}-01`).getTime()) / (365 * 24 * 3600 * 1000);
        return sum + clamp(100 - Math.max(0, years - C.evidence.freshYears) * 25);
      }, 0) / dated.length
    : 0;
  const domestic = srcs.some((s) => s.geography === '대한민국' && !s.referenceOnly);
  const scope = srcs.length === 0 ? 0 : domestic ? 100 : 50;
  const value = round(coverage * w.coverage + recency * w.recency + scope * w.scope);
  return {
    value,
    label: '근거 충실도',
    status: srcs.length ? 'estimated' : 'insufficient-data',
    level: value >= 70 ? 'high' : value >= 45 ? 'medium' : 'low',
    explanation:
      '평가 커버리지, 출처의 최신성, 국내 데이터 포함 여부로 계산한 근거의 충실도입니다. 미래 예측의 정확도나 확률이 아닙니다.' +
      (domestic ? '' : ' 현재는 국내 공식 수치를 직접 수록하지 않아 범위 점수가 절반만 반영됩니다.'),
    sourceIds: srcs.map((s) => s.id),
    breakdown: [
      { label: '평가 커버리지', value: round(coverage), weight: w.coverage },
      { label: '출처 최신성', value: round(recency), weight: w.recency },
      { label: '국내 데이터 범위', value: scope, weight: w.scope },
    ],
  };
}

export function learningTimeScore(hours = 0): number {
  const steps = C.readiness.learningTimeSteps;
  let score: number = steps[0].score;
  for (const s of steps) if (hours >= s.hours) score = s.score;
  return score;
}

/** 프로필에 따라 결정되는 업무 노출 상위·하위 리스트 */
export function splitTasks(assessments: TaskAssessment[]) {
  const evaluated = assessments.filter((a) => a.aiExposureScore !== undefined);
  const exposed = [...evaluated].sort((a, b) => (b.aiExposureScore ?? 0) - (a.aiExposureScore ?? 0));
  const human = [...evaluated]
    .map((a) => ({
      a,
      h:
        (a.humanJudgmentNeed ?? 0) + (a.physicalPresenceNeed ?? 0) + (a.socialInteractionNeed ?? 0) + (a.accountabilityNeed ?? 0),
    }))
    .sort((x, y) => y.h - x.h)
    .map((x) => x.a);
  return { exposed, human, unevaluated: assessments.filter((a) => a.aiExposureScore === undefined) };
}

export type { CareerProfile };
