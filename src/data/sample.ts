import type { CareerProfile } from '../domain/models';

/** 가상 샘플 프로필 — 실제 사용자 데이터가 아님 */
export const SAMPLE_PROFILE: CareerProfile = {
  id: 'sample-profile',
  createdAt: '2026-12-01T00:00:00.000Z',
  nickname: '샘플 사용자',
  currentRole: 'IT 솔루션 기술지원 / 프론트엔드 공통 개발',
  industry: 'IT·소프트웨어',
  experienceYears: 5,
  seniority: '대리·선임',
  region: '대한민국',
  tasks: [
    { id: 's1', title: '고객 기술지원', description: '솔루션 사용 문의·오류 재현·가이드 제공', timeShare: 25, categoryId: 'tech-support' },
    { id: 's2', title: '공통 컴포넌트 구성', description: '화면 공통 컴포넌트 설계·구현', timeShare: 20, categoryId: 'component-design' },
    { id: 's3', title: '업무 데이터 구조 설계', description: '화면 단위 데이터셋·컬럼 구조 설계', timeShare: 15, categoryId: 'data-modeling' },
    { id: 's4', title: '화면·스크립트 분석', description: '고객 화면 스크립트 검토와 개선 제안', timeShare: 15, categoryId: 'code-analysis' },
    { id: 's5', title: '장애 원인 파악', description: '로그 분석과 재현을 통한 원인 규명', timeShare: 15, categoryId: 'incident' },
    { id: 's6', title: 'WAS 기초 운영', description: '배포·재기동·설정 점검', timeShare: 10, categoryId: 'infra-ops' },
  ],
  skills: ['JavaScript', 'HTML', 'CSS', 'SQL', 'Java', 'Tomcat', 'Git'],
  certificates: ['정보처리기사'],
  education: '컴퓨터공학 학사',
  strengths: ['문제해결', '소통', '꼼꼼함', '학습력'],
  automationExperience: '반복 점검을 스크립트로 일부 자동화',
  careerGoal: 'adjacent',
  targetRole: 'WEB/WAS 미들웨어 운영',
  targetIndustries: ['인프라', 'AI', '클라우드'],
  workStyle: '정규직',
  weeklyLearningHours: 6,
  priorities: ['성장', '안정성'],
};
