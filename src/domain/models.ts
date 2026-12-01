// 도메인 모델 — UI 프레임워크와 무관한 순수 타입

export type CareerGoal = 'stay' | 'adjacent' | 'switch' | 'explore';
export type Level3 = 'low' | 'medium' | 'high';
export type MetricStatus = 'measured' | 'estimated' | 'insufficient-data' | 'sample';

export interface CareerTaskInput {
  id: string;
  title: string;
  description?: string;
  /** 업무 비중(%) */
  timeShare: number;
  /** 사용자가 고른 업무 유형(업무 라이브러리 id). 없으면 키워드로 자동 분류 */
  categoryId?: string;
}

export interface CareerProfile {
  id: string;
  createdAt: string;
  nickname?: string;
  currentRole: string;
  industry?: string;
  experienceYears: number;
  seniority?: string;
  region?: string;
  tasks: CareerTaskInput[];
  skills: string[];
  certificates?: string[];
  education?: string;
  strengths?: string[];
  automationExperience?: string;
  careerGoal: CareerGoal;
  targetRole?: string;
  targetIndustries?: string[];
  workStyle?: string;
  weeklyLearningHours?: number;
  priorities?: string[];
  preferredIncomeBand?: string;
}

export interface SourceRecord {
  id: string;
  publisher: string;
  title: string;
  url: string;
  publishedAt?: string;
  dataPeriod?: string;
  accessedAt: string;
  geography: string;
  occupationCode?: string;
  datasetVersion?: string;
  licenseName?: string;
  commercialUseAllowed: boolean | 'unknown';
  /** 서비스 데이터로 포함하지 않고 참고 링크로만 쓰는지 여부 */
  referenceOnly: boolean;
  methodology?: string;
  limitations?: string[];
}

/** 업무 유형 라이브러리 — 1~5 척도 루브릭 */
export interface TaskCategory {
  id: string;
  label: string;
  group: string;
  keywords: string[];
  /** 절차·형식이 정해진 정도 */
  standardization: number;
  /** 디지털 텍스트·데이터·코드로 처리되는 정도 */
  digitalInfo: number;
  humanJudgment: number;
  physicalPresence: number;
  socialInteraction: number;
  accountability: number;
  sourceIds: string[];
  note?: string;
}

export interface TaskAssessment {
  taskId: string;
  label: string;
  description?: string;
  userTimeShare: number;
  categoryId?: string;
  categoryLabel?: string;
  matchedBy: 'user' | 'keyword' | 'none';
  /** 미평가면 undefined */
  aiExposureScore?: number;
  humanJudgmentNeed?: number;
  physicalPresenceNeed?: number;
  socialInteractionNeed?: number;
  accountabilityNeed?: number;
  standardizationLevel?: number;
  sourceIds: string[];
  confidence: Level3;
  rationale: string;
}

export interface MetricResult {
  value?: number;
  label: string;
  status: MetricStatus;
  coverage?: number;
  confidence?: Level3;
  level?: Level3 | 'undetermined';
  explanation: string;
  sourceIds: string[];
  breakdown?: { label: string; value: number; weight: number; note?: string }[];
}

export type RecommendationType = 'expand' | 'adjacent' | 'new';

export interface OccupationRecommendation {
  occupationId: string;
  name: string;
  type: RecommendationType;
  fitScore: number;
  fitBreakdown: { label: string; value: number; weight: number }[];
  reasons: string[];
  transferableSkills: string[];
  missingSkills: string[];
  entryDifficulty: Level3;
  prepMonths: { min: number; max: number; basis: string };
  aiExposure?: number;
  aiExposureBasis: string;
  outlookSourceIds: string[];
  firstAction: string;
  tags: string[];
}

export type ScenarioKind = 'baseline' | 'accelerated' | 'delayed';

export interface CareerScenario {
  horizonYears: 3 | 5 | 10;
  year: number;
  values: Record<ScenarioKind, number>;
  note: string;
}

export interface RoadmapItem {
  id: string;
  period: '30d' | '90d' | '6m' | '1y' | '3y';
  periodLabel: string;
  title: string;
  why: string;
  estimatedHours: number;
  resource?: { label: string; url: string };
  doneCriteria: string;
}

export interface PathComparison {
  key: 'stay' | 'adjacent' | 'switch';
  title: string;
  occupationName: string;
  aiExposure?: number;
  readiness?: number;
  fitScore?: number;
  difficulty: Level3;
  growth: Level3;
  stability: Level3;
  recommended: boolean;
  summary: string;
}

export interface CareerArchetype {
  title: string;
  description: string;
  radar: { label: string; value: number }[];
}

export interface CareerReport {
  id: string;
  profileId: string;
  title: string;
  generatedAt: string;
  dataAsOf: string;
  analysisVersion: string;
  isSample: boolean;
  aiProvider: 'rules' | 'remote';
  profileSummary: {
    role: string;
    industry?: string;
    experienceYears: number;
    seniority?: string;
    skills: string[];
    strengths: string[];
    goal: CareerGoal;
    targetRole?: string;
    weeklyLearningHours: number;
  };
  archetype: CareerArchetype;
  exposure: MetricResult;
  restructuringPressure: MetricResult;
  transitionReadiness: MetricResult;
  evidenceQuality: MetricResult;
  employmentOutlook: MetricResult;
  disappearanceProbability: MetricResult;
  taskAssessments: TaskAssessment[];
  occupationRecommendations: OccupationRecommendation[];
  scenarios: CareerScenario[];
  comparison: PathComparison[];
  roadmap: RoadmapItem[];
  summaryLines: string[];
  narrative: string;
  limitations: string[];
  sourceIds: string[];
}

export interface SavedEntry {
  report: CareerReport;
  profile: CareerProfile;
  checks: Record<string, boolean>;
}
