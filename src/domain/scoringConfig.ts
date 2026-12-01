/**
 * 모든 가중치·가정값을 한 곳에서 관리한다(scoring-config).
 * 화면의 "산정 방식" 안내와 docs/SCORING_METHODOLOGY.md 가 이 값을 그대로 설명한다.
 */
export const SCORING_CONFIG = {
  exposure: {
    /** 자동화 가능 요인 = (표준화 + 디지털 처리)/2 를 0~1로 정규화 */
    /** 사람 중심 요인 = 판단·현장성·대면·책임의 가중 평균 */
    humanWeights: { judgment: 0.35, physical: 0.25, social: 0.2, accountability: 0.2 },
    /** 사람 중심 요인이 노출도를 깎는 최대 비율 */
    humanDampening: 0.6,
    /** 레벨 구간 */
    highThreshold: 60,
    mediumThreshold: 35,
    /** 커버리지가 이 값 미만이면 업무 재편 압력은 '판단 유보' */
    minCoverageForPressure: 50,
  },
  readiness: {
    weights: { skillTransfer: 0.35, experience: 0.25, learningTime: 0.2, gap: 0.2 },
    /** 주당 학습 시간 → 0~100 점수 구간 */
    learningTimeSteps: [
      { hours: 0, score: 10 },
      { hours: 2, score: 35 },
      { hours: 5, score: 60 },
      { hours: 10, score: 85 },
      { hours: 15, score: 100 },
    ],
  },
  match: {
    weights: { skill: 0.4, task: 0.3, interest: 0.15, goal: 0.15 },
    /** 부족 역량 1개를 익히는 데 필요한 학습 시간 가정(최소·최대) */
    hoursPerMissingSkill: { min: 30, max: 60 },
  },
  evidence: {
    weights: { coverage: 0.4, recency: 0.3, scope: 0.3 },
    /** 출처 발행 후 이 기간(년) 이내면 최신성 만점 */
    freshYears: 2,
  },
  /**
   * 시나리오 가정값 — 출처 기반 예측이 아니라 "AI 도입이 이 정도 진행된다면"이라는 가정.
   * 값 = 업무 노출도 중 실제 업무 방식 변화로 이어지는 비율(0~1).
   */
  scenarioAdoption: {
    baseline: { 3: 0.35, 5: 0.5, 10: 0.7 },
    accelerated: { 3: 0.5, 5: 0.7, 10: 0.9 },
    delayed: { 3: 0.2, 5: 0.3, 10: 0.5 },
  } as Record<'baseline' | 'accelerated' | 'delayed', Record<3 | 5 | 10, number>>,
} as const;
