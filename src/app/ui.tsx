import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, BarChart3, Bookmark, Home, Map, User } from 'lucide-react';
import { goBack, navigate } from './router';
import { isToss } from '../services/platform';
import { storage } from '../services/storage';
import { CompassStar } from '../components/Brand';

/* ---------------- Toast ---------------- */
const ToastCtx = createContext<(msg: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<string | null>(null);
  const t = useRef<number | undefined>(undefined);
  const show = useCallback((m: string) => {
    setMsg(m);
    window.clearTimeout(t.current);
    t.current = window.setTimeout(() => setMsg(null), 2800);
  }, []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {msg && (
        <div className="toast" role="status" aria-live="polite">
          {msg}
        </div>
      )}
    </ToastCtx.Provider>
  );
}

/* ---------------- Navigation ---------------- */
export type Tab = 'home' | 'analysis' | 'roadmap' | 'saved' | 'my';

export function latestReportId(): string | undefined {
  return storage.listEntries()[0]?.report.id;
}

export function goTab(tab: Tab) {
  const id = latestReportId();
  const to: Record<Tab, string> = {
    home: '/home',
    analysis: id ? `/r/${id}` : '/input/1',
    roadmap: id ? `/r/${id}/roadmap` : '/input/1',
    saved: '/history',
    my: '/my',
  };
  navigate(to[tab]);
}

const TABS: { id: Tab; label: string; Icon: typeof Home }[] = [
  { id: 'home', label: '홈', Icon: Home },
  { id: 'analysis', label: '분석', Icon: BarChart3 },
  { id: 'roadmap', label: '로드맵', Icon: Map },
  { id: 'saved', label: '저장', Icon: Bookmark },
  { id: 'my', label: '마이페이지', Icon: User },
];

export function BottomNav({ active }: { active?: Tab }) {
  return (
    <nav className="bnav" aria-label="하단 메뉴">
      <ul>
        {TABS.map(({ id, label, Icon }) => (
          <li key={id}>
            <button type="button" aria-current={active === id ? 'page' : undefined} onClick={() => goTab(id)}>
              <Icon size={20} strokeWidth={active === id ? 2.1 : 1.6} aria-hidden="true" />
              {label}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function SideNav({ active }: { active?: Tab }) {
  return (
    <aside className="side" aria-label="사이드 메뉴">
      <div className="logo">
        <CompassStar size={30} tone="gold" ring={false} />
        <div>
          AI직업팔자
          <div style={{ fontSize: 9, letterSpacing: '0.3em', opacity: 0.6, fontWeight: 500 }}>CAREER COMPASS</div>
        </div>
      </div>
      <nav>
        {TABS.map(({ id, label, Icon }) => (
          <button key={id} type="button" aria-current={active === id ? 'page' : undefined} onClick={() => goTab(id)}>
            <Icon size={18} strokeWidth={1.7} aria-hidden="true" />
            {label === '분석' ? '나의 결과' : label === '저장' ? '저장함' : label}
          </button>
        ))}
        <button type="button" onClick={() => navigate('/input/1')}>
          <CompassStar size={18} tone="light" ring={false} />새 분석하기
        </button>
      </nav>
      <div className="foot">
        로그인·결제 없이 무료로 사용해요.
        <br />
        결과는 이 기기에만 저장됩니다.
      </div>
    </aside>
  );
}

/** 공통 화면 틀: 사이드(데스크톱) + 콘텐츠 + 하단 탭(모바일) */
export function Screen({ tab, children, noNav, wide }: { tab?: Tab; children: ReactNode; noNav?: boolean; wide?: boolean }) {
  return (
    <div className="shell">
      {!noNav && <SideNav active={tab} />}
      <div className="main">
        <main className={`page${noNav ? ' no-nav' : ''}${wide ? ' wide' : ''}`}>{children}</main>
        {!noNav && <BottomNav active={tab} />}
      </div>
    </div>
  );
}

/** 상단 바. 토스 인앱에서는 토스 내비게이션 바의 뒤로가기를 쓰므로 자체 뒤로 버튼을 숨긴다. */
export function TopBar({ title, back = true, fallback, right }: { title?: ReactNode; back?: boolean; fallback?: string; right?: ReactNode }) {
  const showBack = back && !isToss();
  return (
    <header className="topbar">
      {showBack && (
        <button type="button" className="back" aria-label="뒤로 가기" onClick={() => goBack(fallback)}>
          <ArrowLeft size={20} />
        </button>
      )}
      {title && <h1 style={showBack ? undefined : { paddingLeft: 6 }}>{title}</h1>}
      <span className="spacer" />
      {right}
    </header>
  );
}

export function useDocumentTitle(t: string) {
  useEffect(() => {
    document.title = `${t} · AI직업팔자`;
  }, [t]);
}

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const on = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="row between" style={{ marginBottom: 12 }}>
          <h2 className="h-md">{title}</h2>
          <button type="button" className="btn-text" onClick={onClose}>
            닫기
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
