# 무료 배포 절차

| 플랫폼 | 방법 | 비용 |
|---|---|---|
| 웹 / PWA(모바일·PC 설치) | GitHub Actions → GitHub Pages(`.github/workflows/pages.yml`). `base: './'` + 해시 라우터라 서브 경로에서 그대로 동작 | 무료 |
| 대체 웹 호스팅 | Cloudflare Pages에 `dist/` 업로드(빌드 명령 `npm run build`, 출력 `dist`) | 무료 기본 도메인 |
| 토스 인앱 | `npm run build:toss` → `ai-job-palja.ait` 업로드 (docs/TOSS_LAUNCH.md) | 무료(콘솔 등록) |

- 유료 도메인·유료 호스팅·유료 API를 쓰지 않습니다.
- PWA: `manifest.webmanifest` + 최소 서비스 워커(웹 HTTPS에서만 등록, 토스에서는 미등록).
- 데이터는 기기에만 저장되므로 서버·DB가 필요 없습니다. 브라우저 데이터 삭제 시 사라질 수 있어 JSON 백업을 제공합니다.
