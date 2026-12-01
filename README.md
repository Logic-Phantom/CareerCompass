# AI직업팔자 · CAREER COMPASS

> 지금의 경력을 분석하고, 미래의 방향을 발견하다.

내 직무의 **실제 업무와 비중**을 입력하면 AI 업무 노출도, 사람 중심 업무, 추천 직업 TOP 5, 1개월~3년 로드맵, 유지·전환 비교를 보여주고 **A4 PDF 결과서**와 **공유 이미지**로 저장하는 무료 커리어 분석 앱입니다.

- 로그인·결제·유료 API 없이 동작(규칙 기반 분석 엔진)
- 입력과 결과는 **기기에만 저장**(서버 없음)
- 하나의 코드로 **웹 / PWA(모바일·PC 설치) / 토스 인앱(앱인토스)** 지원
- 직업 소멸 확률·연봉·근거 없는 전망 수치는 **만들지 않음**

<p align="center"><img src="public/icons/icon-192.png" width="96" alt="AI직업팔자 아이콘"></p>

## 실행

```bash
npm install
npm run dev          # http://localhost:5173
npm test             # 분석 엔진 단위 테스트(vitest)
npm run lint         # ESLint
npm run typecheck    # TypeScript
npm run build        # 웹/PWA 빌드 → dist/
npm run build:toss   # 웹 빌드 + 토스 인앱 번들 → ai-job-palja.ait
npm run icons        # 앱 아이콘·토스 로고(600×600) 재생성
```

Node 22 이상 권장. 환경변수는 모두 선택 사항입니다(`.env.example`).

## 주요 기능

| 기능 | 설명 |
|---|---|
| 4단계 입력 | 현재 커리어 → 실제 업무(비중 100% 검증·균등 분배·예시 태그) → 보유 역량 → 원하는 미래. 자동 임시 저장 |
| 분석 엔진 | 업무 유형 루브릭 기반 노출도, 미평가 커버리지 분리, 업무 재편 압력, 전환 준비도, 근거 충실도 |
| 추천 | 경력 확장형 / 인접 전환형 / 신규 탐색형, 적합도 산식·부족 역량·준비 기간 근거·첫 실행 과제 |
| 시나리오 | 3·5·10년 × 기준/가속/지연(가정값 공개) |
| 로드맵 | 1개월·3개월·6개월·1년·3년, 주당 학습 시간 반영, 무료 학습 자료, 완료 체크(저장) |
| 결과서 | A4 10페이지(표지~근거 및 한계), 목차 이동, PDF 파일 저장·인쇄, 페이지 번호·기준일·버전·면책 |
| 공유 | 4:5 / 1:1 PNG 카드, 샘플 여부 표시, 직무명 표시 옵션, 소득·개인정보 제외 |
| 기록 | 저장함(열기·삭제), JSON 백업/복원, 샘플 초기화, 전체 삭제 |
| 설정 | AI 문장 보강(기본 꺼짐, 동의·전송 항목 미리보기, 실패 시 rules 자동 전환) |
| 샘플 | 가상 프로필(IT 기술지원/프론트엔드 공통 개발 5년차) 결과, 모든 화면에 ‘샘플·화면 예시용’ 표시 |

## 문서

- [제품 범위·화면](docs/PRODUCT_SPEC.md) · [구조](docs/ARCHITECTURE.md) · [지표 산식](docs/SCORING_METHODOLOGY.md)
- [출처·사용권](docs/DATA_SOURCES_AND_LICENSES.md) · [개인정보](docs/PRIVACY.md) · [무료 배포](docs/FREE_DEPLOYMENT.md)
- [토스 인앱 출시](docs/TOSS_LAUNCH.md) · [알려진 한계](docs/KNOWN_LIMITATIONS.md) · [원본 프롬프트](docs/SUPER_PROMPT_ORIGINAL.md)
- 디자인 기준: [design-reference/00-career-compass-ui-board.png](design-reference/00-career-compass-ui-board.png)

## 기술 스택

React 19 + TypeScript + Vite 8, 일반 CSS 디자인 토큰, lucide-react 아이콘, Pretendard(OFL) 폰트, html-to-image + jsPDF(브라우저 내 PDF·PNG 생성), `@apps-in-toss/web-framework` 3.x(토스 환경에서만 동적 로드), vitest, ESLint.

## 작업 내역

### 2026-12-01 — v1.0.0 최초 구현

**프롬프트 검토 후 반영한 개선점**
- 디자인 기준을 원본 프롬프트의 다크 네이비 안 대신, 제공받은 **직업나침반 UI 보드(아이보리·블랙·베이지, 12개 화면 + 태블릿/데스크톱)**로 통일하고 레이아웃을 그대로 구현.
- 서비스명은 요청대로 **AI직업팔자**, 영문 보조명 **CAREER COMPASS**, 나침반 별 아이콘(네이비+골드)으로 브랜드 정리.
- 시안의 카카오·구글·이메일 로그인 → 무로그인 MVP·앱인토스 로그인 정책에 맞춰 “무료 분석 / 샘플 결과서 / 둘러보기”로 교체(레이아웃 유지).
- 시안의 “커리어 생존력·AI 대체 위험·연도별 점수” → 근거 없는 확률로 오해되지 않도록 노출도·재편 압력·준비도·근거 충실도와 **가정값 공개 시나리오**로 교체.
- 스톡 사진 → SVG 산 능선 일러스트로 대체(저작권·심사 대비).
- 토스 WebView에서 `window.print()`가 동작하지 않는 점을 고려해 **PDF를 브라우저 안에서 직접 생성**(jsPDF)하고 토스에서는 `File.saveBase64`로 저장.
- 토스 심사 체크리스트 대응: 라이트 모드, 자체 뒤로가기 버튼 숨김, 시스템 뒤로가기 처리, 외부 링크는 복사 안내, iframe·SSR·외부 로그인 없음.

**구현**
- 분석 엔진(순수 함수) · 업무 유형 루브릭 28종 · 직업 18종 · 출처 메타데이터 10건
- 전 화면(01~12, 분석 진행, 상세 리포트, 저장함, 설정, 분석 방법, 개인정보) 및 반응형(360px~데스크톱 사이드바)
- PDF(A4 10p)·PNG(4:5/1:1)·JSON 백업/복원, PWA 매니페스트·서비스 워커, 앱 아이콘·토스 로고 생성 스크립트
- `apps-in-toss.config.ts`, 토스 번들(.ait) 빌드, GitHub Actions(CI, GitHub Pages 배포)

**검증 결과**
- `npm test` 17개 통과 · `npm run lint` 오류 0 · `npm run typecheck` 오류 0 · `npm run build` 성공 · `ait build` 성공(`ai-job-palja.ait` 약 3.5MB)
- 브라우저(375px 모바일·1366px 데스크톱)에서 스플래시 → 시작 → 샘플 결과 → 06~11 화면, 4단계 입력(유효성·비중 검증·미평가 처리) → 분석 → 결과까지 확인, 콘솔 오류 없음
- 리포트 페이지 PDF 생성(브라우저 내, 한글 정상 출력) 확인

**토스 인앱 출시 진행(2026-12-01)**
- 앱인토스 콘솔에 비게임 앱 `AI직업팔자`(appName `ai-job-palja`) 등록
- 첫 번들 `20261201-1`(deploymentId `01a230a4-9a7e-78bd-ae7a-37ce004adab7`) 업로드 완료 → 토스앱 테스트 QR 발급
- 기본 정보 입력·임시저장: 영어 이름 Career Compass, 부제 “AI 시대 내 커리어 방향 찾기”, 출시 노트·상세 설명
- GitHub Actions CI 통과

- 고객문의 이메일 입력, 2단계 입력·임시저장: 카테고리 `일·비즈니스 > 채용·구직 > 커리어 정보 열람`, 앱 로고·다크모드 로고(나침반 아이콘 600×600), 스크린샷 AI 자동 채우기, 검색 키워드(커리어·직업·이직·진로·AI·직무분석), 주요 기능 “커리어 분석 / Career Check”(홈 화면)

**남은 일**
- 토스 앱으로 QR 실기기 테스트 1회 이상
- 콘솔의 “앱을 등록하기 전에 확인해 주세요” 5개 확약 항목은 계정 소유자가 직접 확인·체크 → 검토 요청 → 승인 후 출시(docs/TOSS_LAUNCH.md)
- GitHub Pages 활성화(Settings → Pages → Source: GitHub Actions) 후 웹 배포
- 국내 고용 전망 원문 데이터 사용권 확인 후 수록, 루브릭 전문가 검증
