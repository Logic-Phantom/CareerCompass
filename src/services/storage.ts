import type { CareerProfile, SavedEntry } from '../domain/models';

/**
 * 로컬 저장 어댑터. 기본은 브라우저 localStorage(토스 WebView 포함).
 * 저장소를 바꿔도 화면이 바뀌지 않도록 이 모듈의 함수만 사용한다.
 */
const K = {
  draft: 'ajp.profileDraft.v1',
  entries: 'ajp.entries.v1',
  settings: 'ajp.settings.v1',
  onboarded: 'ajp.onboarded.v1',
};

export interface AppSettings {
  aiEnhance: boolean;
  aiConsent: boolean;
  showRoleInShare: boolean;
  nickname: string;
}

export const DEFAULT_SETTINGS: AppSettings = { aiEnhance: false, aiConsent: false, showRoleInShare: true, nickname: '' };

function read<T>(k: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(k);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(k: string, v: unknown) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
}

/** 입력 도중 임시 저장본. manualShares: 업무 비중을 직접 고쳤는가(고쳤으면 자동 균등을 멈춘다) */
export type ProfileDraft = Partial<CareerProfile> & { step?: number; manualShares?: boolean };

export const storage = {
  getDraft: () => read<ProfileDraft | null>(K.draft, null),
  saveDraft: (d: ProfileDraft) => write(K.draft, d),
  clearDraft: () => localStorage.removeItem(K.draft),

  listEntries: (): SavedEntry[] => read<SavedEntry[]>(K.entries, []),
  getEntry: (id: string) => read<SavedEntry[]>(K.entries, []).find((e) => e.report.id === id),
  saveEntry: (e: SavedEntry) => {
    const list = read<SavedEntry[]>(K.entries, []).filter((x) => x.report.id !== e.report.id);
    list.unshift(e);
    return write(K.entries, list.slice(0, 30));
  },
  updateChecks: (id: string, checks: Record<string, boolean>) => {
    const list = read<SavedEntry[]>(K.entries, []).map((x) => (x.report.id === id ? { ...x, checks } : x));
    write(K.entries, list);
  },
  deleteEntry: (id: string) => write(K.entries, read<SavedEntry[]>(K.entries, []).filter((x) => x.report.id !== id)),

  getSettings: (): AppSettings => ({ ...DEFAULT_SETTINGS, ...read<Partial<AppSettings>>(K.settings, {}) }),
  saveSettings: (s: AppSettings) => write(K.settings, s),

  isOnboarded: () => read<boolean>(K.onboarded, false),
  setOnboarded: () => write(K.onboarded, true),

  exportAll: () =>
    JSON.stringify(
      { app: 'AI직업팔자', version: 1, exportedAt: new Date().toISOString(), entries: read<SavedEntry[]>(K.entries, []), settings: storage.getSettings() },
      null,
      2,
    ),
  importAll: (json: string): { ok: boolean; count: number; message: string } => {
    try {
      const data = JSON.parse(json) as { app?: string; entries?: SavedEntry[] };
      if (!data || !Array.isArray(data.entries)) return { ok: false, count: 0, message: '올바른 AI직업팔자 백업 파일이 아닙니다.' };
      const valid = data.entries.filter((e) => e?.report?.id && e?.profile?.currentRole);
      const cur = read<SavedEntry[]>(K.entries, []);
      const ids = new Set(cur.map((e) => e.report.id));
      const merged = [...valid.filter((e) => !ids.has(e.report.id)), ...cur].slice(0, 30);
      write(K.entries, merged);
      return { ok: true, count: valid.length, message: `${valid.length}개의 결과를 가져왔습니다.` };
    } catch {
      return { ok: false, count: 0, message: '파일을 읽을 수 없습니다. JSON 형식을 확인해주세요.' };
    }
  },
  clearAll: () => Object.values(K).forEach((k) => localStorage.removeItem(k)),
};
