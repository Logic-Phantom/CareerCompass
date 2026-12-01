# 토스 인앱(앱인토스) 출시 가이드

공식 문서: https://developers-apps-in-toss.toss.im/ (SDK 3.x, 2026-12-01 확인)

## 1. 이 저장소의 준비 상태

| 항목 | 상태 |
|---|---|
| SDK | `@apps-in-toss/web-framework` 3.12.0 |
| 설정 | `apps-in-toss.config.ts` — `appName: 'ai-job-palja'`, 라이트 테마 내비게이션 바, 권한 없음 |
| 번들 | `npm run build:toss` → 루트에 `ai-job-palja.ait` 생성(약 3.5MB, 한도 100MB) |
| 앱 로고 | `store/toss-app-logo-600.png` (600×600 PNG, 배경색 있음, 라운드 없음, 사람 얼굴 없음) |
| 라이트 모드 | 적용(체크리스트 요구 사항) |
| 내비게이션 | 토스 환경에서는 자체 뒤로가기 버튼을 숨기고 토스 내비게이션 바만 사용. 시스템 뒤로가기는 앱 내 이전 화면 → 첫 화면이면 미니앱 종료(`graniteEvent.backEvent` + `closeView`) |
| 로그인·결제·광고 | 없음(토스 로그인 외 로그인 금지 정책 준수) |
| 외부 링크 | 토스 환경에서는 외부 도메인으로 이동하지 않고 링크를 복사해 안내 |
| iframe·SSR·eval | 사용하지 않음(CSR 정적 번들) |
| 파일 저장 | `File.saveBase64`(PDF·PNG·JSON), PDF는 지원 시 `File.openPDFViewer`로 열기 |
| 공유 | `getTossShareLink('intoss://ai-job-palja')` + `share()` |
| AI 생성물 고지 | 기본은 규칙 기반 문장. AI 문장 보강을 켠 경우 “AI가 생성했습니다” 표시 |

## 2. 콘솔 등록 정보(입력값 초안)

| 항목 | 값 |
|---|---|
| 앱 이름(한글) | AI직업팔자 |
| 영문 이름(15자 이하) | Career Compass |
| appName | ai-job-palja (등록 후 변경 불가 — config와 반드시 일치) |
| 부제 | 내 경력으로 미리 보는 AI 시대 커리어 |
| 카테고리 | 라이프스타일/자기계발 계열(콘솔 목록에서 가장 가까운 항목 선택) |
| 기능(한글 10자 이하) | 커리어 분석, 직업 추천, 커리어 로드맵 |
| 앱 로고 | store/toss-app-logo-600.png |
| 스크린샷(선택) | 세로 636×1048 PNG 3장 이상 — `store/screenshots/` |

## 3. 출시 절차

1. https://apps-in-toss.toss.im/ 에 토스 비즈니스 계정으로 로그인(만 19세 이상, 본인 명의 토스 로그인)
2. 워크스페이스 생성 → 제작자 이름 입력(10자 이하)
3. 앱 → **+등록하기** → 위 표의 이름·appName 입력
4. 앱 출시 → 기본 정보·로고·스크린샷·카테고리·지원 이메일 입력
5. 번들 업로드
   - 콘솔에서 `ai-job-palja.ait` 업로드, 또는
   - 콘솔 **키** 메뉴에서 API 키 발급 → `npx ait token add` → `npm run deploy:toss`
6. **토스앱 테스트**(QR)로 실제 기기에서 1회 이상 확인
7. **검토 요청하기** → 영업일 기준 3~7일
8. 승인 후 **출시하기**

> 사업자 정보·정산 정보는 사용자 본인 정보이므로 콘솔에서 직접 입력해야 합니다.
