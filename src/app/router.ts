import { useEffect, useState } from 'react';

/**
 * 해시 기반 경량 라우터 — 정적 호스팅(GitHub Pages·Cloudflare Pages)과 토스 WebView 번들
 * 어디서든 서버 설정 없이 동작한다. 브라우저/토스 뒤로가기는 history 로 처리된다.
 */
const parse = () => {
  const raw = window.location.hash.replace(/^#/, '') || '/';
  const [path, query = ''] = raw.split('?');
  return { path: path || '/', query: new URLSearchParams(query) };
};

let depth = 0;

export function navigate(to: string, opts: { replace?: boolean } = {}) {
  const url = `#${to}`;
  if (opts.replace) {
    window.history.replaceState(null, '', url);
  } else {
    window.history.pushState(null, '', url);
    depth += 1;
  }
  window.dispatchEvent(new HashChangeEvent('hashchange'));
  window.scrollTo(0, 0);
}

/** 앱 안에서 뒤로 갈 곳이 있으면 뒤로, 없으면 대체 경로로 이동 */
export function goBack(fallback = '/home') {
  if (depth > 0) {
    window.history.back(); // popstate 에서 depth 감소
  } else {
    navigate(fallback, { replace: true });
  }
}

export const canGoBack = () => depth > 0;

window.addEventListener('popstate', () => {
  if (depth > 0) depth -= 1;
});

export function useRoute() {
  const [route, setRoute] = useState(parse);
  useEffect(() => {
    const on = () => setRoute(parse());
    window.addEventListener('hashchange', on);
    window.addEventListener('popstate', on);
    return () => {
      window.removeEventListener('hashchange', on);
      window.removeEventListener('popstate', on);
    };
  }, []);
  return route;
}

export function match(pattern: string, path: string): Record<string, string> | null {
  const p = pattern.split('/').filter(Boolean);
  const s = path.split('/').filter(Boolean);
  if (p.length !== s.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < p.length; i++) {
    if (p[i].startsWith(':')) params[p[i].slice(1)] = decodeURIComponent(s[i]);
    else if (p[i] !== s[i]) return null;
  }
  return params;
}
