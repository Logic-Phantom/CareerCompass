# 구조와 데이터 흐름

```
src/
  app/          router.ts(해시 라우터), ui.tsx(Screen·TopBar·BottomNav·SideNav·Toast·Modal)
  components/   Brand.tsx(나침반 로고·산 일러스트 SVG), Charts.tsx(게이지·도넛·바·레이더·날씨)
  screens/      Intro(01~03) · Wizard(04) · Analyzing · Result(05~11) · Report(A4) · My(12·설정·출처)
  domain/       models.ts(타입) · scoringConfig.ts(가중치) · scoring.ts(노출도) · matching.ts(추천·준비도) · report.ts(리포트 조합)
  data/         tasks.ts(업무 루브릭) · occupations.ts(직업) · sources.ts(출처) · sample.ts(가상 샘플)
  services/     storage.ts(localStorage 어댑터) · platform.ts(웹/토스 분기) · exporter.ts(PDF·PNG·JSON) · ai.ts(provider)
tests/          engine.test.ts (vitest)
```

## 흐름

1. 위저드가 입력을 `localStorage`에 자동 임시 저장 → 완료 시 `sessionStorage`에 프로필을 넘기고 `/analyzing`
2. 분석 화면이 `assessTasks → computeExposure → recommend → buildReport` 순으로 **순수 함수**를 실행
3. (선택) `enhanceNarrative`가 비식별 데이터로 문장만 보강, 실패 시 rules
4. `storage.saveEntry({report, profile, checks})` → `/r/:id`
5. 결과 화면은 저장된 리포트만 읽어 렌더(점수 재계산 없음 → 재열기 시 동일)

## 원칙

- 분석 엔진(`domain/`)은 React·브라우저 API에 의존하지 않습니다.
- 모든 리포트에 `analysisVersion`, `dataAsOf`, `isSample` 저장.
- 플랫폼 차이는 `services/platform.ts`에만 둡니다. 토스 SDK는 토스 WebView에서만 동적 import.
- 저장소를 바꾸려면 `services/storage.ts`만 교체(Supabase 등은 선택 사항, 현재 미사용).
