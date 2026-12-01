import type {
  CareerArchetype,
  CareerProfile,
  CareerReport,
  CareerScenario,
  Level3,
  MetricResult,
  OccupationRecommendation,
  PathComparison,
  RoadmapItem,
  TaskAssessment,
} from './models';
import { assessTasks, computeEvidence, computeExposure, computePressure, splitTasks } from './scoring';
import { computeReadiness, detectCurrentOccupation, occupationExposure, recommend } from './matching';
import { SCORING_CONFIG as C } from './scoringConfig';
import { ANALYSIS_VERSION, DATA_AS_OF } from '../data/sources';
import { OCCUPATION_MAP } from '../data/occupations';

export const GOAL_LABEL: Record<CareerProfile['careerGoal'], string> = {
  stay: '현재 직무 유지',
  adjacent: '인접 직무 전환',
  switch: '완전 전환',
  explore: '아직 모름',
};

export const LEVEL_LABEL: Record<Level3 | 'undetermined', string> = {
  low: '낮음',
  medium: '보통',
  high: '높음',
  undetermined: '판단 유보',
};

const STRENGTH_AXES: Record<string, string[]> = {
  분석력: ['분석력', '문제해결', '꼼꼼함', '논리력'],
  기술력: ['기술 이해', '학습력', '문제해결', '실행력'],
  소통력: ['소통', '협업', '설득', '공감'],
  실행력: ['실행력', '책임감', '꼼꼼함', '리더십'],
  창의성: ['창의성', '기획력', '호기심', '설득'],
};

export function buildArchetype(profile: CareerProfile, assessments: TaskAssessment[]): CareerArchetype {
  const strengths = profile.strengths ?? [];
  const groups = assessments.map((a) => a.categoryId ?? '');
  const has = (...ids: string[]) => groups.some((g) => ids.includes(g));
  const radar = Object.entries(STRENGTH_AXES).map(([label, keys]) => {
    let v = 40 + strengths.filter((s) => keys.includes(s)).length * 18;
    if (label === '기술력') v += Math.min(24, profile.skills.length * 4);
    if (label === '소통력' && has('tech-support', 'sales', 'project-mgmt', 'training', 'customer-service')) v += 12;
    if (label === '분석력' && has('data-analysis', 'code-analysis', 'incident', 'data-modeling')) v += 12;
    if (label === '실행력') v += Math.min(15, profile.experienceYears * 2);
    if (label === '창의성' && has('planning', 'design-visual', 'marketing-content', 'component-design')) v += 12;
    return { label, value: Math.min(95, Math.round(v)) };
  });
  const sorted = [...radar].sort((a, b) => b.value - a.value);
  const [a, b] = sorted;
  const TITLE: Record<string, string> = {
    분석력: '원인을 끝까지 파고드는',
    기술력: '기술로 문제를 푸는',
    소통력: '사람과 기술을 잇는',
    실행력: '맡은 일을 끝내는',
    창의성: '새 방향을 그리는',
  };
  const NOUN: Record<string, string> = {
    분석력: '분석가',
    기술력: '해결사',
    소통력: '연결자',
    실행력: '실행가',
    창의성: '설계자',
  };
  return {
    title: `${TITLE[a.label]} ${NOUN[b.label]}`,
    description: `입력한 강점과 업무 구성을 보면 ${a.label}과 ${b.label}이 두드러집니다. 이 조합은 AI가 만든 결과를 검증하고 실제 업무에 맞게 적용하는 역할에서 강점이 됩니다. (사용자 응답 기반)`,
    radar,
  };
}

export function buildScenarios(exposure: MetricResult, baseYear: number): CareerScenario[] {
  const ex = exposure.value;
  return ([3, 5, 10] as const).map((h) => {
    const v = (k: 'baseline' | 'accelerated' | 'delayed') => (ex === undefined ? 0 : Math.round(ex * C.scenarioAdoption[k][h]));
    return {
      horizonYears: h,
      year: baseYear + h,
      values: { baseline: v('baseline'), accelerated: v('accelerated'), delayed: v('delayed') },
      note:
        h === 3
          ? '반복 업무부터 AI 보조 도구가 붙는 단계(가정)'
          : h === 5
            ? '업무 절차와 역할 분담이 재구성되는 단계(가정)'
            : '도구가 보편화되어 역할 정의가 바뀌는 단계(가정)',
    };
  });
}

function pickPath(recs: OccupationRecommendation[], type: 'adjacent' | 'new') {
  return recs.find((r) => r.type === type) ?? recs.find((r) => r.type !== 'expand') ?? recs[0];
}

export function buildComparison(
  profile: CareerProfile,
  exposure: MetricResult,
  recs: OccupationRecommendation[],
  currentExposure: number | undefined,
): PathComparison[] {
  const adj = pickPath(recs, 'adjacent');
  const nw = recs.find((r) => r.type === 'new' && r.occupationId !== adj?.occupationId) ?? recs.find((r) => r !== adj);
  const lvl = (v?: number): Level3 => (v === undefined ? 'medium' : v >= 65 ? 'high' : v >= 40 ? 'medium' : 'low');
  const inv = (l: Level3): Level3 => (l === 'high' ? 'low' : l === 'low' ? 'high' : 'medium');
  const stayEx = exposure.value ?? currentExposure;
  const rows: PathComparison[] = [
    {
      key: 'stay',
      title: '현재 직무 유지',
      occupationName: profile.currentRole,
      aiExposure: stayEx,
      difficulty: 'low',
      growth: stayEx !== undefined && stayEx >= 60 ? 'low' : 'medium',
      stability: inv(lvl(stayEx)),
      recommended: false,
      summary: 'AI 도구를 업무에 붙여 생산성과 검증 역량을 높이는 방향',
    },
  ];
  if (adj)
    rows.push({
      key: 'adjacent',
      title: '인접 직무 전환',
      occupationName: adj.name,
      aiExposure: adj.aiExposure,
      fitScore: adj.fitScore,
      difficulty: adj.entryDifficulty,
      growth: 'high',
      stability: inv(lvl(adj.aiExposure)),
      recommended: false,
      summary: `기존 경험(${adj.transferableSkills.slice(0, 2).join(', ') || '업무 경험'})을 살려 이동`,
    });
  if (nw)
    rows.push({
      key: 'switch',
      title: '완전 직무 변경',
      occupationName: nw.name,
      aiExposure: nw.aiExposure,
      fitScore: nw.fitScore,
      difficulty: nw.entryDifficulty === 'low' ? 'medium' : 'high',
      growth: 'high',
      stability: 'medium',
      recommended: false,
      summary: '새 분야 학습이 필요하지만 관심·학습 시간에 따라 선택 가능',
    });
  const pref: Record<CareerProfile['careerGoal'], PathComparison['key']> = {
    stay: 'stay',
    adjacent: 'adjacent',
    switch: 'switch',
    explore: (adj?.fitScore ?? 0) >= (nw?.fitScore ?? 0) ? 'adjacent' : 'switch',
  };
  const rec = rows.find((r) => r.key === pref[profile.careerGoal]) ?? rows[0];
  rec.recommended = true;
  return rows;
}

export function buildRoadmap(profile: CareerProfile, target: OccupationRecommendation | undefined, assessments: TaskAssessment[]): RoadmapItem[] {
  const hours = Math.max(1, profile.weeklyLearningHours ?? 3);
  const occ = target ? OCCUPATION_MAP[target.occupationId] : undefined;
  const res = occ?.resources ?? [];
  const missing = target?.missingSkills ?? [];
  const { exposed, human } = splitTasks(assessments);
  const topExposed = exposed[0]?.label ?? '반복 업무';
  const topHuman = human[0]?.label ?? '핵심 업무';
  // 학습 시간이 적으면 같은 기간 안에 소화할 분량을 줄인다(주당 시간 × 기간 주수 상한)
  const weeks: Record<RoadmapItem['period'], number> = { '30d': 4, '90d': 8, '6m': 13, '1y': 26, '3y': 104 };
  let cur: RoadmapItem['period'] = '30d';
  const scale = (base: number) => Math.max(2, Math.round(Math.min(base, (hours * weeks[cur]) / 2)));
  const at = (p: RoadmapItem['period']) => {
    cur = p;
    return p;
  };
  const items: RoadmapItem[] = [
    {
      id: 'r30-1',
      period: at('30d'),
      periodLabel: '1개월',
      title: '현재 업무 정리와 역량 진단',
      why: `‘${topExposed}’처럼 노출도가 높은 업무와 ‘${topHuman}’처럼 사람이 맡아야 할 업무를 구분해야 준비 방향이 정해집니다.`,
      estimatedHours: scale(6),
      resource: { label: '고용24 직업정보에서 목표 직무 찾아보기', url: 'https://www.work24.go.kr/' },
      doneCriteria: '업무별 소요 시간·AI 활용 가능 여부를 표 1장으로 정리',
    },
    {
      id: 'r30-2',
      period: at('30d'),
      periodLabel: '1개월',
      title: missing[0] ? `${missing[0]} 기초 학습 시작` : 'AI 도구 업무 적용 실험',
      why: missing[0] ? `‘${target?.name}’에 필요한 역량 중 아직 보유하지 않은 항목입니다.` : '현재 업무에 AI 보조 도구를 붙여 효과를 측정합니다.',
      estimatedHours: scale(10),
      resource: res[0],
      doneCriteria: '공식 문서·무료 과정의 기초 단원 완료 및 학습 노트 작성',
    },
    {
      id: 'r90-1',
      period: at('90d'),
      periodLabel: '3개월',
      title: `‘${topExposed}’에 AI 도구 적용해 보기`,
      why: '노출도가 높은 업무일수록 도구를 먼저 다루는 사람이 역할을 재설계하는 쪽에 섭니다.',
      estimatedHours: scale(12),
      resource: { label: 'Prompt Engineering Guide(한국어)', url: 'https://www.promptingguide.ai/kr' },
      doneCriteria: '도입 전·후 소요 시간과 품질 차이를 기록한 메모 1건',
    },
    {
      id: 'r90-2',
      period: at('90d'),
      periodLabel: '3개월',
      title: occ ? occ.firstAction : '작은 결과물 1개 만들기',
      why: '학습만으로는 증빙이 남지 않습니다. 작게라도 공개 가능한 결과물이 필요합니다.',
      estimatedHours: scale(20),
      resource: res[1] ?? res[0],
      doneCriteria: '결과물과 과정을 정리한 문서(또는 저장소) 공개',
    },
    {
      id: 'r6m-1',
      period: at('6m'),
      periodLabel: '6개월',
      title: missing.length > 1 ? `${missing.slice(1, 3).join('·')} 실습 프로젝트` : '실무 프로젝트 경험 확보',
      why: '목표 직무의 부족 역량을 실제 문제에 적용해 봐야 면접·업무에서 설명할 수 있습니다.',
      estimatedHours: scale(40),
      resource: res[2] ?? res[0],
      doneCriteria: '포트폴리오 항목 1개 완성(문제·접근·결과·회고 포함)',
    },
    {
      id: 'r1y-1',
      period: at('1y'),
      periodLabel: '1년차',
      title: target ? `‘${target.name}’ 지원 가능 수준의 증빙 구축` : '목표 직무 구체화',
      why: '1년 단위로 경험·결과물·추천인을 모아야 전환 또는 역할 확대 협상이 가능합니다.',
      estimatedHours: scale(80),
      resource: { label: '고용24 직업훈련 검색(국비·무료 과정)', url: 'https://www.work24.go.kr/' },
      doneCriteria: '이력서에 목표 직무 관련 경험 3줄 이상 추가',
    },
    {
      id: 'r3y-1',
      period: at('3y'),
      periodLabel: '3년차',
      title: '전문성 심화와 역할 확대',
      why: 'AI가 대신하기 어려운 판단·책임 영역에서 전문성을 인정받는 단계입니다.',
      estimatedHours: scale(150),
      resource: { label: 'K-MOOC 무료 강좌', url: 'https://www.kmooc.kr/' },
      doneCriteria: '사내·외 발표, 리드 역할, 또는 목표 직무로의 이동 중 1개 달성',
    },
  ];
  return items;
}

export interface BuildOptions {
  id?: string;
  isSample?: boolean;
  now?: Date;
  narrative?: string;
  aiProvider?: 'rules' | 'remote';
}

export function buildReport(profile: CareerProfile, opts: BuildOptions = {}): CareerReport {
  const now = opts.now ?? new Date();
  const assessments = assessTasks(profile.tasks);
  const exposure = computeExposure(assessments);
  const pressure = computePressure(assessments, exposure);
  const recs = recommend(profile, assessments);
  const targetRec =
    (profile.targetRole && recs.find((r) => r.name.includes(profile.targetRole!) || profile.targetRole!.includes(r.name.split(' ')[0]))) ||
    (profile.careerGoal === 'explore' && !profile.targetRole ? undefined : recs.find((r) => profile.careerGoal === 'stay' || r.type !== 'expand') ?? recs[0]);
  const readiness = computeReadiness(profile, targetRec);
  const current = detectCurrentOccupation(profile, assessments);
  const sourceIds = [...new Set([...exposure.sourceIds, ...recs.flatMap((r) => r.outlookSourceIds), 'internal-rubric', 'ilo-2023-genai', 'oecd-2023-eo'])];
  const evidence = computeEvidence(exposure, sourceIds, now);
  const { exposed, human, unevaluated } = splitTasks(assessments);
  const archetype = buildArchetype(profile, assessments);

  const employmentOutlook: MetricResult = {
    label: '고용 수요 전망',
    status: 'insufficient-data',
    explanation: '직업 코드·지역·기간이 맞는 공식 전망 원문을 앱에 수록하지 않았습니다. 아래 출처 링크에서 원문을 확인하세요.',
    sourceIds: ['keis-outlook', 'work24-jobinfo'],
  };
  const disappearance: MetricResult = {
    label: '직업 소멸 확률',
    status: 'insufficient-data',
    explanation: '신뢰할 수 있는 확률 자료 없음 — 추정하지 않음',
    sourceIds: [],
  };

  const summaryLines: string[] = [];
  if (exposed[0])
    summaryLines.push(`‘${exposed[0].label}’ 업무의 AI 노출도가 가장 높게 평가되었습니다. 다만 이는 직업 소멸 확률이 아닙니다.`);
  if (human[0]) summaryLines.push(`‘${human[0].label}’처럼 판단·책임이 큰 업무는 당신의 경험이 계속 중요하게 쓰입니다.`);
  if (recs[0]) summaryLines.push(`가장 잘 맞는 다음 방향은 ‘${recs[0].name}’입니다(추천 적합도 ${recs[0].fitScore}점).`);
  if (unevaluated.length) summaryLines.push(`미평가 업무 ${unevaluated.length}개는 점수에 포함하지 않았습니다.`);

  const limitations = [
    '업무 노출도는 자체 루브릭 기반 추정값이며, 전문가 패널·실측 데이터로 검증되지 않았습니다.',
    '고용 전망·연봉·직업 소멸 확률은 신뢰할 수 있는 자료가 없어 표시하지 않습니다.',
    '시나리오의 도입 속도는 가정값이며 예측이 아닙니다.',
    '개인 전환 준비도와 커리어 명식은 사용자 응답 기반으로, 개인의 가치나 능력을 평가하지 않습니다.',
    '이 결과는 진로 참고 정보이며 채용·소득·고용 안정성을 보장하지 않습니다.',
  ];

  const narrative =
    opts.narrative ??
    `지금의 경력은 끝이 아니라, 다음 단계의 재료입니다. ${profile.currentRole} 업무 가운데 ` +
      `${exposed[0] ? `‘${exposed[0].label}’은 AI 도구가 빠르게 보조할 수 있는 영역이고, ` : ''}` +
      `${human[0] ? `‘${human[0].label}’은 사람의 판단과 책임이 중심인 영역입니다. ` : ''}` +
      `사라질 직업을 맞히는 대신, 바뀔 업무를 먼저 준비하는 것이 이 리포트의 목적입니다.`;

  return {
    id: opts.id ?? `rpt_${now.getTime().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    profileId: profile.id,
    title: `${profile.currentRole} 커리어 리포트`,
    generatedAt: now.toISOString(),
    dataAsOf: DATA_AS_OF,
    analysisVersion: ANALYSIS_VERSION,
    isSample: opts.isSample ?? false,
    aiProvider: opts.aiProvider ?? 'rules',
    profileSummary: {
      role: profile.currentRole,
      industry: profile.industry,
      experienceYears: profile.experienceYears,
      seniority: profile.seniority,
      skills: profile.skills,
      strengths: profile.strengths ?? [],
      goal: profile.careerGoal,
      targetRole: profile.targetRole,
      weeklyLearningHours: profile.weeklyLearningHours ?? 0,
    },
    archetype,
    exposure: opts.isSample ? { ...exposure, status: 'sample' } : exposure,
    restructuringPressure: pressure,
    transitionReadiness: readiness,
    evidenceQuality: evidence,
    employmentOutlook,
    disappearanceProbability: disappearance,
    taskAssessments: assessments,
    occupationRecommendations: recs,
    scenarios: buildScenarios(exposure, now.getFullYear()),
    comparison: buildComparison(profile, exposure, recs, current ? occupationExposure(current) : undefined),
    roadmap: buildRoadmap(profile, targetRec ?? recs[0], assessments),
    summaryLines,
    narrative,
    limitations,
    sourceIds,
  };
}
