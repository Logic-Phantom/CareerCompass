/**
 * 실행 플랫폼 추상화 — 일반 웹/PWA 와 토스 인앱(앱인토스 WebView)을 같은 코드로 지원한다.
 * 토스 SDK는 토스 환경에서만 동적 import 하여 일반 웹 번들에 영향을 주지 않는다.
 */
declare global {
  interface Window {
    ReactNativeWebView?: unknown;
  }
}

export const isToss = (): boolean => typeof window !== 'undefined' && window.ReactNativeWebView != null;

export const platformName = (): '토스 인앱' | '웹' => (isToss() ? '토스 인앱' : '웹');

const sdk = () => import('@apps-in-toss/web-framework');

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

/** 파일 저장: 토스 → File.saveBase64, 웹 → 다운로드 링크 */
export async function saveFile(blob: Blob, fileName: string, mimeType: string): Promise<'saved' | 'downloaded'> {
  if (isToss()) {
    const { File } = await sdk();
    if (!File.saveBase64.isSupported()) throw new Error('토스 앱을 최신 버전으로 업데이트하면 저장할 수 있어요.');
    await File.saveBase64({ data: await blobToBase64(blob), fileName, mimeType });
    return 'saved';
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'downloaded';
}

/** 토스 네이티브 PDF 뷰어로 열기(지원 시) */
export async function openPdfInToss(blob: Blob, filename: string): Promise<boolean> {
  if (!isToss()) return false;
  const { File } = await sdk();
  if (!File.openPDFViewer?.isSupported?.()) return false;
  await File.openPDFViewer({ data: await blobToBase64(blob), filename });
  return true;
}

/** 텍스트 공유: 토스 → 공유 시트(토스 공유 링크), 웹 → Web Share API → 클립보드 */
export async function shareText(text: string): Promise<'shared' | 'copied'> {
  if (isToss()) {
    const { getTossShareLink, share } = await sdk();
    let link = '';
    try {
      link = await getTossShareLink('intoss://ai-job-palja');
    } catch {
      /* 출시 전(샌드박스)에는 링크 생성이 실패할 수 있음 */
    }
    await share({ message: link ? `${text}\n${link}` : text });
    return 'shared';
  }
  if (navigator.share) {
    try {
      await navigator.share({ title: 'AI직업팔자', text, url: location.href.split('#')[0] });
      return 'shared';
    } catch {
      /* 사용자가 취소 */
    }
  }
  await copyText(text);
  return 'copied';
}

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
}

/**
 * 외부 링크 열기. 토스 인앱 정책상 외부 도메인 이동을 최소화해야 하므로
 * 토스에서는 링크를 복사해 안내하고, 웹에서는 새 창으로 연다.
 */
export async function openExternal(url: string): Promise<'opened' | 'copied'> {
  if (isToss()) {
    await copyText(url);
    return 'copied';
  }
  window.open(url, '_blank', 'noopener,noreferrer');
  return 'opened';
}

/** 토스 시스템 뒤로가기 이벤트 구독(첫 화면에서는 기본 동작=미니앱 종료) */
export async function onTossBack(handler: () => boolean): Promise<() => void> {
  if (!isToss()) return () => {};
  const { graniteEvent, closeView } = await sdk();
  return graniteEvent.addEventListener('backEvent', {
    onEvent: () => {
      if (!handler()) void closeView();
    },
  });
}

/** 핵심 지표용 이벤트. 이름만 보낸다(입력값·위치·사진 정보는 넣지 않음). */
export type AppEvent = 'analysis_completed' | 'result_kept';

/** 토스 밖이거나 실패해도 앱 동작에 영향을 주지 않는다. */
export async function logEvent(name: AppEvent): Promise<void> {
  if (!isToss()) return;
  try {
    const { Analytics } = await sdk();
    await Analytics.log({ log_name: name, log_type: 'event', params: {} });
  } catch {
    // 통계 실패는 사용자에게 알리지 않는다
  }
}

/** 리뷰 요청 창(설치된 SDK 타입: Review.request, isSupported 확인 필요). 토스 밖·미지원 버전이면 false */
export async function reviewSupported(): Promise<boolean> {
  if (!isToss()) return false;
  try {
    const { Review } = await sdk();
    return Review.request.isSupported();
  } catch {
    return false;
  }
}

export async function requestReview(): Promise<void> {
  const { Review } = await sdk();
  await Review.request();
}
