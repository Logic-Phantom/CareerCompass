import type { CareerProfile, Level3, MetricResult, OccupationRecommendation, RecommendationType, TaskAssessment } from './models';
import { OCCUPATIONS, SKILL_ALIASES, type Occupation } from '../data/occupations';
import { TASK_MAP } from '../data/tasks';
import { SCORING_CONFIG as C } from './scoringConfig';
import { categoryExposure, clamp, learningTimeScore } from './scoring';

const key = (s: string) => s.toLowerCase().replace(/[\s·.\-_/]/g, '');

/** 사용자가 입력한 기술 → 정규화된 기술 키 집합 */
export function normalizeSkills(skills: string[]): Set<string> {
  const out = new Set<string>();
  for (const raw of skills) {
    const k = key(raw);
    if (!k) continue;
    out.add(k);
    for (const [canon, aliases] of Object.entries(SKILL_ALIASES)) {
      if (key(canon) === k || aliases.some((a) => key(a) === k)) out.add(key(canon));
    }
  }
  return out;
}

function hasSkill(userSkills: Set<string>, required: string): boolean {
  const r = key(required);
  if (userSkills.has(r)) return true;
  for (const u of userSkills) if (u.length >= 2 && (u.includes(r) || r.includes(u))) return true;
  return false;
}

const DISPLAY: Record<string, string> = {
  javascript: 'JavaScript', typescript: 'TypeScript', react: 'React', java: 'Java', python: 'Python', sql: 'SQL',
  linux: 'Linux', was: 'WAS', tomcat: 'Tomcat', docker: 'Docker', kubernetes: 'Kubernetes', aws: 'AWS', cloud: '클라우드',
  llm: 'LLM 활용', html: 'HTML', css: 'CSS', git: 'Git', api: 'API 설계', ci: 'CI/CD', etl: 'ETL', terraform: 'Terraform',
  spring: 'Spring', figma: 'Figma',
};
export const displaySkill = (s: string) => DISPLAY[s] ?? s;

/** 현재 직무명 → 가장 가까운 직업 데이터(없으면 업무 구성으로 추정) */
export function detectCurrentOccupation(profile: CareerProfile, assessments: TaskAssessment[]): Occupation | undefined {
  const role = profile.currentRole.toLowerCase();
  const byName = OCCUPATIONS.find((o) => o.roleKeywords.some((k) => role.includes(k.toLowerCase())));
  if (byName) return byName;
  let best: { o: Occupation; s: number } | undefined;
  for (const o of OCCUPATIONS) {
    const s = taskOverlap(o, assessments);
    if (s > 0 && (!best || s > best.s)) best = { o, s };
  }
  return best?.o;
}

/** 직업의 핵심 업무와 사용자 업무가 겹치는 비중(0~1, 업무 비중 가중) */
export function taskOverlap(o: Occupation, assessments: TaskAssessment[]): number {
  const total = assessments.reduce((s, a) => s + a.userTimeShare, 0) || 1;
  const hit = assessments.filter((a) => a.categoryId && o.coreTasks.includes(a.categoryId)).reduce((s, a) => s + a.userTimeShare, 0);
  return hit / total;
}

/** 직업 자체의 업무 노출도 = 핵심 업무 유형 노출도 평균(같은 루브릭 기반) */
export function occupationExposure(o: Occupation): number {
  const vals = o.coreTasks.map((id) => TASK_MAP[id]).filter(Boolean).map(categoryExposure);
  return Math.round(vals.reduce((s, v) => s + v, 0) / (vals.length || 1));
}

const GOAL_FIT: Record<CareerProfile['careerGoal'], Record<RecommendationType, number>> = {
  stay: { expand: 100, adjacent: 55, new: 25 },
  adjacent: { expand: 60, adjacent: 100, new: 50 },
  switch: { expand: 30, adjacent: 65, new: 100 },
  explore: { expand: 70, adjacent: 80, new: 80 },
};

export function recommend(profile: CareerProfile, assessments: TaskAssessment[]): OccupationRecommendation[] {
  const skills = normalizeSkills([...profile.skills, ...(profile.certificates ?? [])]);
  const current = detectCurrentOccupation(profile, assessments);
  const interests = [...(profile.targetIndustries ?? []), profile.targetRole ?? '', profile.industry ?? ''].join(' ').toLowerCase();
  const targetText = (profile.targetRole ?? '').toLowerCase();
  const w = C.match.weights;
  const hours = Math.max(1, profile.weeklyLearningHours ?? 3);

  const recs = OCCUPATIONS.filter((o) => o.id !== current?.id || profile.careerGoal === 'stay').map((o) => {
    const have = o.skills.filter((s) => hasSkill(skills, s));
    const missing = o.skills.filter((s) => !hasSkill(skills, s));
    const skillScore = (have.length / o.skills.length) * 100;
    const overlap = taskOverlap(o, assessments);
    const taskScore = clamp(overlap * 150);
    const interestHit = o.interests.some((i) => interests.includes(i)) || o.tags.some((t) => interests.includes(t.toLowerCase()));
    const targetHit = targetText.length > 1 && (o.name.toLowerCase().includes(targetText) || o.roleKeywords.some((k) => targetText.includes(k.toLowerCase())));
    const interestScore = targetHit ? 100 : interestHit ? 70 : 20;
    const type: RecommendationType =
      current && o.id === current.id ? 'expand' : current && o.family === current.family && overlap >= 0.25 ? 'expand' : overlap >= 0.2 ? 'adjacent' : 'new';
    const goalScore = GOAL_FIT[profile.careerGoal][type];
    const fit = Math.round(skillScore * w.skill + taskScore * w.task + interestScore * w.interest + goalScore * w.goal);
    const difficulty: Level3 = missing.length <= 2 ? 'low' : missing.length <= 4 ? 'medium' : 'high';
    const minM = Math.max(1, Math.round((missing.length * C.match.hoursPerMissingSkill.min) / hours / 4.3));
    const maxM = Math.max(minM + 1, Math.round((missing.length * C.match.hoursPerMissingSkill.max) / hours / 4.3));
    const reasons: string[] = [];
    if (overlap > 0) reasons.push(`현재 업무의 ${Math.round(overlap * 100)}%가 이 직무의 핵심 업무와 겹칩니다.`);
    if (have.length) reasons.push(`보유 기술 ${have.length}개(${have.slice(0, 3).map(displaySkill).join(', ')})를 그대로 활용할 수 있습니다.`);
    if (targetHit) reasons.push('입력한 희망 직무와 일치합니다.');
    else if (interestHit) reasons.push('관심 분야와 맞닿아 있습니다.');
    if (!reasons.length) reasons.push('새로운 분야지만 학습 계획에 따라 도전할 수 있는 방향입니다.');
    const exp = occupationExposure(o);
    return {
      occupationId: o.id,
      name: o.name,
      type,
      fitScore: fit,
      fitBreakdown: [
        { label: '기술 일치', value: Math.round(skillScore), weight: w.skill },
        { label: '업무 연관', value: Math.round(taskScore), weight: w.task },
        { label: '관심·희망', value: interestScore, weight: w.interest },
        { label: '목표 방향', value: goalScore, weight: w.goal },
      ],
      reasons,
      transferableSkills: have.map(displaySkill),
      missingSkills: missing.map(displaySkill),
      entryDifficulty: difficulty,
      prepMonths: {
        min: missing.length ? minM : 0,
        max: missing.length ? maxM : 1,
        basis: `부족 역량 ${missing.length}개 × 역량당 ${C.match.hoursPerMissingSkill.min}~${C.match.hoursPerMissingSkill.max}시간(가정) ÷ 주 ${hours}시간`,
      },
      aiExposure: exp,
      aiExposureBasis: '이 직무의 핵심 업무 유형 노출도 평균(자체 루브릭 추정)',
      outlookSourceIds: o.outlookSourceIds,
      firstAction: o.firstAction,
      tags: o.tags,
    } satisfies OccupationRecommendation;
  });
  recs.sort((a, b) => b.fitScore - a.fitScore);
  return recs.slice(0, 5);
}

/** 개인 전환 준비도 — 목표 직무(희망 직무 또는 1순위 추천)에 대해서만 계산 */
export function computeReadiness(profile: CareerProfile, target: OccupationRecommendation | undefined): MetricResult {
  if (!target) {
    return {
      label: '개인 전환 준비도',
      status: 'insufficient-data',
      explanation: '비교할 목표 직무가 없어 계산하지 않았습니다.',
      sourceIds: [],
    };
  }
  const w = C.readiness.weights;
  const skill = target.fitBreakdown.find((b) => b.label === '기술 일치')?.value ?? 0;
  const exp = target.fitBreakdown.find((b) => b.label === '업무 연관')?.value ?? 0;
  const time = learningTimeScore(profile.weeklyLearningHours ?? 0);
  const total = target.transferableSkills.length + target.missingSkills.length || 1;
  const gap = Math.round((1 - target.missingSkills.length / total) * 100 * 0.6 + Math.min(40, profile.experienceYears * 6));
  const value = Math.round(skill * w.skillTransfer + exp * w.experience + time * w.learningTime + clamp(gap) * w.gap);
  return {
    value,
    label: '개인 전환 준비도',
    status: 'estimated',
    confidence: 'low',
    level: value >= 65 ? 'high' : value >= 40 ? 'medium' : 'low',
    explanation: `‘${target.name}’ 기준, 사용자 응답 기반으로 계산한 준비 수준입니다. 개인의 가치나 능력을 평가하는 점수가 아닙니다.`,
    sourceIds: ['internal-rubric'],
    breakdown: [
      { label: '기존 기술 전이', value: Math.round(skill), weight: w.skillTransfer },
      { label: '경험 연관성', value: Math.round(exp), weight: w.experience },
      { label: '학습 가능 시간', value: time, weight: w.learningTime },
      { label: '역량 격차·경력', value: clamp(gap), weight: w.gap },
    ],
  };
}
