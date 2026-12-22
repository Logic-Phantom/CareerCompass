import { describe, expect, it } from 'vitest';
import type { CareerProfile, TaskAssessment } from '../src/domain/models';
import { assessTasks, categoryExposure, computeExposure, computePressure, evenShares, validateShares, withEvenShares } from '../src/domain/scoring';
import { buildReport } from '../src/domain/report';
import { recommend } from '../src/domain/matching';
import { enhanceNarrative } from '../src/services/ai';
import { SAMPLE_PROFILE } from '../src/data/sample';
import { TASK_CATEGORIES, TASK_MAP } from '../src/data/tasks';

const task = (id: string, share: number, score?: number): TaskAssessment => ({
  taskId: id,
  label: id,
  userTimeShare: share,
  matchedBy: score === undefined ? 'none' : 'user',
  aiExposureScore: score,
  standardizationLevel: score === undefined ? undefined : 3,
  sourceIds: score === undefined ? [] : ['internal-rubric'],
  confidence: 'low',
  rationale: '',
});

const base: CareerProfile = {
  ...SAMPLE_PROFILE,
  id: 'p1',
  careerGoal: 'adjacent',
};

describe('업무 노출도 계산', () => {
  it('업무 비중 가중 평균을 계산한다', () => {
    const r = computeExposure([task('a', 60, 80), task('b', 40, 30)]);
    expect(r.value).toBe(60); // 80*0.6 + 30*0.4
    expect(r.coverage).toBe(100);
  });

  it('미평가 업무를 0점으로 취급하지 않고 커버리지로 분리한다', () => {
    const r = computeExposure([task('a', 50, 80), task('b', 50)]);
    expect(r.value).toBe(80);
    expect(r.coverage).toBe(50);
  });

  it('평가된 업무가 없으면 점수를 만들지 않는다', () => {
    const r = computeExposure([task('a', 100)]);
    expect(r.value).toBeUndefined();
    expect(r.status).toBe('insufficient-data');
  });

  it('커버리지가 낮으면 업무 재편 압력은 판단 유보', () => {
    const ex = computeExposure([task('a', 30, 90), task('b', 70)]);
    expect(computePressure([task('a', 30, 90), task('b', 70)], ex).level).toBe('undetermined');
  });

  it('루브릭 노출도는 0~100 범위이며 반복 업무가 대면 돌봄보다 높다', () => {
    for (const c of TASK_CATEGORIES) {
      const v = categoryExposure(c);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(100);
    }
    expect(categoryExposure(TASK_MAP['data-entry'])).toBeGreaterThan(categoryExposure(TASK_MAP['care']));
  });

  it('키워드가 없는 업무는 미평가로 남는다', () => {
    const [a] = assessTasks([{ id: 'x', title: '거래처 미팅 동행', timeShare: 100 }]);
    expect(a.aiExposureScore).toBeUndefined();
    expect(a.matchedBy).toBe('none');
  });
});

describe('업무 비중 검증', () => {
  it('합계가 100이 아니면 오류', () => {
    expect(validateShares([{ timeShare: 50 }, { timeShare: 30 }]).ok).toBe(false);
    expect(validateShares([{ timeShare: 50 }, { timeShare: 50 }]).ok).toBe(true);
    expect(validateShares([]).ok).toBe(false);
  });
  it('균등 분배 합계는 정확히 100', () => {
    for (const n of [1, 3, 6, 7]) expect(evenShares(n).reduce((a, b) => a + b, 0)).toBe(100);
  });
});

describe('리포트', () => {
  it('출처가 없으면 소멸 확률·고용 전망 수치를 만들지 않는다', () => {
    const r = buildReport(base);
    expect(r.disappearanceProbability.value).toBeUndefined();
    expect(r.disappearanceProbability.explanation).toContain('추정하지 않음');
    expect(r.employmentOutlook.value).toBeUndefined();
  });

  it('샘플 결과는 샘플로 표시되고 실제 결과는 아니다', () => {
    const s = buildReport(SAMPLE_PROFILE, { isSample: true });
    expect(s.isSample).toBe(true);
    expect(s.exposure.status).toBe('sample');
    const real = buildReport(base);
    expect(real.isSample).toBe(false);
    expect(real.exposure.status).not.toBe('sample');
  });

  it('희망 방향이 바뀌면 추천 결과가 달라진다', () => {
    const a = buildReport({ ...base, careerGoal: 'stay', targetRole: undefined });
    const b = buildReport({ ...base, careerGoal: 'switch', targetRole: undefined, targetIndustries: ['마케팅', '콘텐츠'] });
    expect(a.occupationRecommendations.map((x) => x.occupationId)).not.toEqual(b.occupationRecommendations.map((x) => x.occupationId));
  });

  it('추천은 최대 5개, 적합도 내림차순', () => {
    const recs = recommend(base, assessTasks(base.tasks));
    expect(recs.length).toBeLessThanOrEqual(5);
    for (let i = 1; i < recs.length; i++) expect(recs[i - 1].fitScore).toBeGreaterThanOrEqual(recs[i].fitScore);
  });

  it('로드맵·시나리오·비교가 생성된다', () => {
    const r = buildReport(base);
    expect(r.roadmap.length).toBeGreaterThanOrEqual(5);
    expect(r.scenarios.map((s) => s.horizonYears)).toEqual([3, 5, 10]);
    expect(r.comparison.filter((c) => c.recommended)).toHaveLength(1);
  });
});

describe('AI provider fallback', () => {
  const report = buildReport(base);
  it('미설정·미동의 시 rules', async () => {
    expect((await enhanceNarrative(report, { enabled: false, consent: false })).provider).toBe('rules');
    expect((await enhanceNarrative(report, { enabled: true, consent: false, url: 'https://x.test' })).provider).toBe('rules');
  });
  it('API 오류 시 rules 로 돌아간다', async () => {
    const fetcher = (async () => new Response('quota', { status: 429 })) as typeof fetch;
    const r = await enhanceNarrative(report, { enabled: true, consent: true, url: 'https://x.test', fetcher });
    expect(r.provider).toBe('rules');
    expect(r.fallbackReason).toContain('429');
  });
  it('네트워크 실패 시 rules', async () => {
    const fetcher = (async () => {
      throw new Error('net');
    }) as typeof fetch;
    expect((await enhanceNarrative(report, { enabled: true, consent: true, url: 'https://x.test', fetcher })).provider).toBe('rules');
  });
  it('성공 시 문장만 대체(점수 불변)', async () => {
    const fetcher = (async () => new Response(JSON.stringify({ narrative: '보강된 문장' }), { status: 200 })) as typeof fetch;
    const r = await enhanceNarrative(report, { enabled: true, consent: true, url: 'https://x.test', fetcher });
    expect(r.provider).toBe('remote');
    expect(r.narrative).toBe('보강된 문장');
  });
});

describe('빠른 입력(예시 업무·건너뛰기)', () => {
  it('업무 수가 몇 개든 자동 비중 합계가 100이고 다른 값은 그대로다', () => {
    for (let n = 1; n <= 10; n++) {
      const list = withEvenShares(Array.from({ length: n }, (_, i) => ({ id: `t${i}`, title: `업무${i}`, timeShare: 0 })));
      expect(validateShares(list).ok).toBe(true);
      expect(list.map((t) => t.title)).toEqual(Array.from({ length: n }, (_, i) => `업무${i}`));
    }
  });

  it('3·4단계를 건너뛰어 역량·목표가 비어 있어도 결과가 나온다', () => {
    const r = buildReport({
      ...base,
      tasks: withEvenShares(base.tasks),
      skills: [],
      certificates: [],
      strengths: [],
      education: undefined,
      automationExperience: undefined,
      careerGoal: 'explore',
      targetRole: undefined,
      targetIndustries: [],
      workStyle: undefined,
      priorities: [],
    });
    expect(r.exposure.value).toBeTypeOf('number');
    expect(r.occupationRecommendations.length).toBeGreaterThan(0);
    expect(r.summaryLines.length).toBeGreaterThan(0);
  });
});
