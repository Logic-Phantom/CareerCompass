import type { TaskCategory } from '../domain/models';

const R = ['internal-rubric', 'ilo-2025-refined', 'onet-db'];

/**
 * 업무 유형 라이브러리 v1.
 * 각 축은 1(낮음)~5(높음). 점수는 자체 루브릭에 따른 "추정"이며 원문 통계가 아니다.
 *  S: 표준화  D: 디지털 정보 처리  J: 사람의 판단  P: 현장·물리적 존재  Soc: 대면·관계  A: 결과 책임
 */
type Row = [id: string, label: string, group: string, keywords: string[], S: number, D: number, J: number, P: number, Soc: number, A: number, note?: string];

const ROWS: Row[] = [
  ['doc-writing', '문서·보고서 작성', '사무·문서', ['문서', '보고서', '작성', '기안', '회의록', '매뉴얼', '보고'], 4, 5, 2, 1, 1, 2],
  ['data-entry', '자료 수집·입력·정리', '사무·문서', ['자료 수집', '입력', '정리', '엑셀', '취합', '데이터 입력', '집계'], 5, 5, 1, 1, 1, 1],
  ['translation', '번역·요약·교정', '사무·문서', ['번역', '요약', '교정', '교열', '검수'], 4, 5, 2, 1, 1, 2],
  ['scheduling', '일정·행정 지원', '사무·문서', ['일정', '행정', '예약', '총무', '결재', '비품'], 4, 4, 2, 2, 2, 1],
  ['data-analysis', '데이터 분석·리포팅', '데이터', ['분석', '데이터', '통계', '리포트', '대시보드', 'sql', '지표'], 3, 5, 3, 1, 1, 3],
  ['data-modeling', '업무 데이터 구조 설계', '데이터', ['데이터 구조', '스키마', '테이블 설계', 'erd', '모델링', 'db 설계'], 3, 5, 4, 1, 2, 3],
  ['coding-routine', '정형화된 코드 구현', '개발', ['코딩', '구현', '개발', '화면 개발', 'crud', '퍼블리싱', '스크립트 작성'], 4, 5, 2, 1, 1, 3],
  ['component-design', '공통 컴포넌트·아키텍처 설계', '개발', ['공통 컴포넌트', '컴포넌트', '아키텍처', '프레임워크', '설계', '모듈'], 3, 5, 4, 1, 2, 4],
  ['code-analysis', '화면·스크립트·코드 분석', '개발', ['코드 분석', '스크립트 분석', '화면 분석', '소스 분석', '리뷰', '디버깅'], 3, 5, 3, 1, 1, 3],
  ['incident', '장애 원인 파악·대응', '운영', ['장애', '원인 파악', '트러블슈팅', '이슈 대응', '긴급', '복구', '로그'], 2, 4, 4, 2, 3, 5],
  ['infra-ops', '서버·WAS·인프라 운영', '운영', ['서버', 'was', '인프라', '배포', '리눅스', '미들웨어', '운영', '모니터링', '클라우드'], 3, 4, 3, 2, 2, 5],
  ['security', '보안 점검·정책 관리', '운영', ['보안', '취약점', '접근 권한', '정책', '감사'], 3, 4, 4, 1, 2, 5],
  ['qa-testing', '테스트·품질 검증', '개발', ['테스트', 'qa', '검증', '품질', '시험'], 4, 5, 3, 1, 1, 3],
  ['tech-support', '고객 기술지원·문의 응대', '고객', ['기술지원', '고객 지원', '문의', '응대', '헬프데스크', 'cs', '상담'], 3, 4, 3, 1, 4, 3],
  ['customer-service', '정형 고객 상담·안내', '고객', ['고객 상담', '안내', '콜센터', '민원', '응대 매뉴얼'], 4, 4, 2, 1, 4, 2],
  ['sales', '영업·제안·협상', '고객', ['영업', '제안', '협상', '수주', '세일즈', '계약'], 2, 3, 4, 3, 5, 4],
  ['planning', '서비스·사업 기획', '기획', ['기획', '전략', '사업', '서비스 기획', '로드맵', '요구사항'], 2, 4, 5, 1, 3, 4],
  ['marketing-content', '마케팅 콘텐츠 제작', '기획', ['마케팅', '콘텐츠', '카피', 'sns', '광고', '홍보'], 3, 5, 3, 1, 2, 2],
  ['design-visual', '시각·UI 디자인 제작', '디자인', ['디자인', 'ui', '시안', '배너', '그래픽', '피그마'], 3, 5, 3, 1, 2, 2],
  ['ux-research', '사용자 조사·UX 리서치', '디자인', ['사용자 조사', 'ux', '인터뷰', '리서치', '사용성'], 2, 3, 4, 2, 5, 3],
  ['project-mgmt', '프로젝트 관리·일정 조율', '관리', ['프로젝트 관리', 'pm', '일정 관리', '조율', '협업', '커뮤니케이션'], 2, 3, 4, 2, 5, 5],
  ['people-mgmt', '팀원 관리·코칭', '관리', ['팀 관리', '코칭', '면담', '평가', '리더', '채용'], 1, 2, 5, 3, 5, 5],
  ['training', '교육·강의·온보딩', '관리', ['교육', '강의', '온보딩', '멘토링', '트레이닝'], 2, 3, 4, 4, 5, 3],
  ['accounting', '회계·정산 처리', '재무', ['회계', '정산', '세금', '전표', '결산', '경리'], 5, 5, 2, 1, 1, 4],
  ['legal-review', '계약·규정 검토', '재무', ['계약 검토', '법무', '규정', '컴플라이언스', '약관'], 3, 5, 4, 1, 2, 5],
  ['field-work', '현장 설치·점검·작업', '현장', ['현장', '설치', '점검', '방문', '정비', '장비'], 2, 2, 3, 5, 3, 4],
  ['care', '돌봄·대인 서비스', '현장', ['돌봄', '간호', '케어', '상담 치료', '대인 서비스'], 1, 1, 4, 5, 5, 5],
  ['ai-ops', 'AI 도구 도입·운영', '개발', ['ai', '프롬프트', 'llm', '자동화', '챗봇', '생성형'], 2, 5, 4, 1, 2, 4],
];

export const TASK_CATEGORIES: TaskCategory[] = ROWS.map(([id, label, group, keywords, s, d, j, p, soc, a, note]) => ({
  id,
  label,
  group,
  keywords,
  standardization: s,
  digitalInfo: d,
  humanJudgment: j,
  physicalPresence: p,
  socialInteraction: soc,
  accountability: a,
  sourceIds: R,
  note,
}));

export const TASK_MAP: Record<string, TaskCategory> = Object.fromEntries(TASK_CATEGORIES.map((t) => [t.id, t]));

/** 업무 입력 단계에서 보여줄 예시 태그 */
export const EXAMPLE_TASK_TAGS: { title: string; categoryId: string }[] = [
  { title: '고객 기술지원', categoryId: 'tech-support' },
  { title: '공통 컴포넌트 구성', categoryId: 'component-design' },
  { title: '업무 데이터 구조 설계', categoryId: 'data-modeling' },
  { title: '화면·스크립트 분석', categoryId: 'code-analysis' },
  { title: '장애 원인 파악', categoryId: 'incident' },
  { title: 'WAS 기초 운영', categoryId: 'infra-ops' },
  { title: '보고서 작성', categoryId: 'doc-writing' },
  { title: '자료 정리·입력', categoryId: 'data-entry' },
  { title: '데이터 분석', categoryId: 'data-analysis' },
  { title: '서비스 기획', categoryId: 'planning' },
  { title: '프로젝트 일정 조율', categoryId: 'project-mgmt' },
  { title: '마케팅 콘텐츠 제작', categoryId: 'marketing-content' },
];
