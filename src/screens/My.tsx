import { useRef, useState } from 'react';
import { ChevronRight, Database, Download, FileText, Info, Lock, Settings, Trash2, Upload, UserRound } from 'lucide-react';
import { navigate } from '../app/router';
import { Modal, Screen, TopBar, useDocumentTitle, useToast } from '../app/ui';
import { storage, type AppSettings } from '../services/storage';
import { exportJson } from '../services/exporter';
import { platformName } from '../services/platform';
import { proxyUrl, toPayload } from '../services/ai';
import { SOURCES, DATA_AS_OF, ANALYSIS_VERSION } from '../data/sources';
import { TASK_CATEGORIES } from '../data/tasks';
import { categoryExposure } from '../domain/scoring';
import { SCORING_CONFIG } from '../domain/scoringConfig';
import { SAMPLE_REPORT_ID, loadSample } from './Analyzing';
import { CompassStar } from '../components/Brand';

/* 12. 마이페이지 */
export function MyScreen() {
  useDocumentTitle('마이페이지');
  const toast = useToast();
  const [, force] = useState(0);
  const entries = storage.listEntries();
  const s = storage.getSettings();
  const fileRef = useRef<HTMLInputElement>(null);
  const [confirm, setConfirm] = useState(false);
  const latest = entries.find((e) => !e.report.isSample) ?? entries[0];
  return (
    <Screen tab="my">
      <TopBar title="마이페이지" back={false} />
      <section className="card">
        <div className="row">
          <div style={{ width: 52, height: 52, borderRadius: '50%', background: 'var(--ink)', display: 'grid', placeItems: 'center' }}>
            <CompassStar size={34} tone="gold" ring={false} />
          </div>
          <div style={{ flex: 1 }}>
            <div className="h-md">{s.nickname || '게스트'}</div>
            <div className="cap">{latest ? `${latest.report.profileSummary.role} · ${latest.report.profileSummary.experienceYears}년차` : '아직 분석 기록이 없어요'}</div>
          </div>
          <button type="button" className="btn-text" onClick={() => navigate('/settings')} aria-label="설정">
            <ChevronRight size={18} />
          </button>
        </div>
      </section>

      <div className="section-title">
        <h2>나의 분석 이력</h2>
        <button type="button" className="more" onClick={() => navigate('/history')}>
          전체 <ChevronRight size={14} />
        </button>
      </div>
      <section className="card" style={{ padding: '4px 18px' }}>
        {entries.slice(0, 3).map((e) => (
          <div key={e.report.id} className="list-row">
            <FileText size={18} />
            <div style={{ flex: 1 }}>
              <div className="h-sm">{new Date(e.report.generatedAt).toLocaleDateString('ko-KR')}</div>
              <div className="tiny">{e.report.isSample ? '샘플 결과서' : `${e.report.profileSummary.role} 분석`}</div>
            </div>
            <button type="button" className="btn btn-line btn-sm" onClick={() => navigate(`/r/${e.report.id}`)}>
              결과 다시보기
            </button>
          </div>
        ))}
        {!entries.length && <p className="cap">저장된 결과가 없어요.</p>}
      </section>

      <section className="card" style={{ padding: '4px 18px', marginTop: 12 }}>
        <button type="button" className="list-btn" onClick={() => navigate('/input/1')}>
          <UserRound size={18} /> <span className="grow">내 정보로 새로 분석하기</span> <ChevronRight size={16} color="#aaa" />
        </button>
        <button type="button" className="list-btn" onClick={() => navigate('/settings')}>
          <Settings size={18} /> <span className="grow">설정 · AI 문장 보강</span> <ChevronRight size={16} color="#aaa" />
        </button>
        <button type="button" className="list-btn" onClick={() => navigate('/about')}>
          <Info size={18} /> <span className="grow">데이터 출처 · 분석 방법</span> <ChevronRight size={16} color="#aaa" />
        </button>
        <button type="button" className="list-btn" onClick={() => navigate('/privacy')}>
          <Lock size={18} /> <span className="grow">개인정보 안내</span> <ChevronRight size={16} color="#aaa" />
        </button>
      </section>

      <div className="section-title">
        <h2>데이터 관리</h2>
      </div>
      <section className="card" style={{ padding: '4px 18px' }}>
        <button
          type="button"
          className="list-btn"
          onClick={async () => {
            try {
              toast(await exportJson(storage.exportAll()));
            } catch (err) {
              toast(err instanceof Error ? err.message : '내보내기에 실패했어요.');
            }
          }}
        >
          <Download size={18} /> <span className="grow">JSON으로 내보내기(백업)</span>
        </button>
        <button type="button" className="list-btn" onClick={() => fileRef.current?.click()}>
          <Upload size={18} /> <span className="grow">JSON 가져오기(복원)</span>
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={async (ev) => {
            const f = ev.target.files?.[0];
            if (!f) return;
            if (f.size > 5_000_000) return toast('파일이 너무 커요(최대 5MB).');
            const r = storage.importAll(await f.text());
            toast(r.message);
            ev.target.value = '';
            force((x) => x + 1);
          }}
        />
        <button
          type="button"
          className="list-btn"
          onClick={() => {
            storage.deleteEntry(SAMPLE_REPORT_ID);
            loadSample();
            toast('샘플 데이터를 초기화했어요.');
            force((x) => x + 1);
          }}
        >
          <Database size={18} /> <span className="grow">샘플 데이터 초기화</span>
        </button>
        <button type="button" className="list-btn" style={{ color: 'var(--risk-high)' }} onClick={() => setConfirm(true)}>
          <Trash2 size={18} /> <span className="grow">저장된 데이터 전체 삭제</span>
        </button>
      </section>
      <p className="tiny" style={{ marginTop: 12 }}>
        결과는 이 기기({platformName()})의 저장 공간에만 보관돼요. 브라우저 데이터 삭제·앱 재설치 시 사라질 수 있으니 필요하면 백업해 두세요.
        <br />
        데이터 기준 {DATA_AS_OF} · 분석 버전 {ANALYSIS_VERSION}
      </p>
      <Modal open={confirm} onClose={() => setConfirm(false)} title="전체 데이터 삭제">
        <p style={{ marginTop: 0 }}>저장된 분석 결과 {entries.length}개, 입력 중인 정보, 설정이 모두 삭제되며 되돌릴 수 없어요.</p>
        <div className="row">
          <button type="button" className="btn btn-line" onClick={() => setConfirm(false)}>
            취소
          </button>
          <button
            type="button"
            className="btn btn-dark"
            onClick={() => {
              storage.clearAll();
              setConfirm(false);
              toast('모든 데이터를 삭제했어요.');
              navigate('/home', { replace: true });
            }}
          >
            삭제하기
          </button>
        </div>
      </Modal>
    </Screen>
  );
}

/* 저장된 리포트 */
export function HistoryScreen() {
  useDocumentTitle('저장함');
  const toast = useToast();
  const [list, setList] = useState(storage.listEntries());
  return (
    <Screen tab="saved">
      <TopBar title="저장된 결과" back={false} />
      <p className="lead">로그인 없이 이 기기에 저장된 리포트예요.</p>
      {list.length === 0 && (
        <div className="card" style={{ textAlign: 'center' }}>
          <p className="cap">저장된 결과가 없어요.</p>
          <button type="button" className="btn btn-dark" onClick={() => navigate('/input/1')}>
            분석 시작하기
          </button>
        </div>
      )}
      {list.map((e) => (
        <div key={e.report.id} className="card">
          <div className="row between" style={{ alignItems: 'flex-start' }}>
            <div>
              <div className="h-sm">
                {e.report.title} {e.report.isSample && <span className="badge sample">샘플</span>}
              </div>
              <div className="tiny">
                {new Date(e.report.generatedAt).toLocaleString('ko-KR')} · 노출도 {e.report.exposure.value ?? '미평가'}
              </div>
            </div>
          </div>
          <div className="row" style={{ marginTop: 12, gap: 8 }}>
            <button type="button" className="btn btn-dark btn-sm" style={{ flex: 1 }} onClick={() => navigate(`/r/${e.report.id}`)}>
              열기
            </button>
            <button type="button" className="btn btn-line btn-sm" style={{ flex: 1 }} onClick={() => navigate(`/r/${e.report.id}/save`)}>
              저장·공유
            </button>
            <button
              type="button"
              className="btn btn-line btn-sm"
              aria-label="삭제"
              onClick={() => {
                storage.deleteEntry(e.report.id);
                setList(storage.listEntries());
                toast('결과를 삭제했어요.');
              }}
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>
      ))}
    </Screen>
  );
}

/* 설정 */
export function SettingsScreen() {
  useDocumentTitle('설정');
  const toast = useToast();
  const [s, setS] = useState<AppSettings>(storage.getSettings());
  const [preview, setPreview] = useState(false);
  const update = (p: Partial<AppSettings>) => {
    const next = { ...s, ...p };
    setS(next);
    storage.saveSettings(next);
  };
  const latest = storage.listEntries()[0];
  const hasProxy = !!proxyUrl();
  return (
    <Screen tab="my">
      <TopBar title="설정" fallback="/my" />
      <div className="field">
        <label htmlFor="nick">표시 이름 (선택)</label>
        <input id="nick" className="input" maxLength={12} value={s.nickname} placeholder="예) 민준" onChange={(e) => update({ nickname: e.target.value })} />
        <span className="hint">이 기기 홈 화면 인사말에만 쓰여요. 결과서·외부 전송에는 포함하지 않아요.</span>
      </div>
      <section className="card">
        <label className="check" style={{ justifyContent: 'space-between', width: '100%' }}>
          <span>공유 이미지에 직무명 표시</span>
          <input type="checkbox" checked={s.showRoleInShare} onChange={(e) => update({ showRoleInShare: e.target.checked })} />
        </label>
      </section>
      <div className="section-title">
        <h2>AI 문장 보강 (선택)</h2>
        <span className="badge gray">기본 꺼짐</span>
      </div>
      <section className="card">
        <p className="cap" style={{ marginTop: 0 }}>
          기본 분석은 외부 AI 없이 규칙 기반으로 동작해요. 켜면 결과 요약 문장만 무료 AI 프록시로 보강하며, 점수·추천은 바뀌지 않아요.
        </p>
        <p className="cap">
          현재 AI 제공자: <b>{hasProxy ? '사용자 지정 무료 프록시' : '규칙 기반(rules) — 프록시 미설정'}</b>
        </p>
        <label className="check" style={{ justifyContent: 'space-between', width: '100%', marginBottom: 10 }}>
          <span>AI 문장 보강 사용</span>
          <input type="checkbox" checked={s.aiEnhance} disabled={!hasProxy} onChange={(e) => update({ aiEnhance: e.target.checked })} />
        </label>
        <label className="check" style={{ justifyContent: 'space-between', width: '100%' }}>
          <span>비식별 데이터 외부 전송에 동의</span>
          <input type="checkbox" checked={s.aiConsent} disabled={!hasProxy} onChange={(e) => update({ aiConsent: e.target.checked })} />
        </label>
        <button type="button" className="btn btn-line btn-sm" style={{ marginTop: 12 }} onClick={() => (latest ? setPreview(true) : toast('먼저 분석을 1회 진행해주세요.'))}>
          전송 항목 미리보기
        </button>
        <p className="tiny">
          무료 티어 AI는 입력 데이터가 서비스 개선에 사용될 수 있어요. 제공자 약관을 확인한 뒤 사용하세요. 오류·한도 초과 시 자동으로 규칙 기반으로 돌아가며 유료 API로 전환하지 않아요.
        </p>
      </section>
      <Modal open={preview} onClose={() => setPreview(false)} title="외부로 보내는 항목">
        <p className="cap" style={{ marginTop: 0 }}>이름·직무명 원문·업무 설명·회사명은 보내지 않아요.</p>
        <pre style={{ fontSize: 11, background: '#f3f2ef', padding: 12, borderRadius: 10, overflow: 'auto', maxHeight: 300 }}>{latest ? JSON.stringify(toPayload(latest.report), null, 2) : ''}</pre>
      </Modal>
    </Screen>
  );
}

/* 데이터 출처·분석 방법 */
export function AboutScreen() {
  useDocumentTitle('분석 방법');
  const c = SCORING_CONFIG;
  return (
    <Screen tab="my">
      <TopBar title="데이터 출처 · 분석 방법" fallback="/my" />
      <section className="card">
        <div className="h-sm">지표 정의</div>
        <ul className="cap" style={{ paddingLeft: 18, lineHeight: 1.75 }}>
          <li><b>AI 업무 노출도</b>: 평가된 업무의 노출도를 업무 비중으로 가중 평균. 직업 소멸 확률이 아님.</li>
          <li><b>업무 재편 압력</b>: 노출도 70% + 업무 표준화 30%. 커버리지 {c.exposure.minCoverageForPressure}% 미만이면 판단 유보.</li>
          <li><b>개인 전환 준비도</b>: 기술 전이 {c.readiness.weights.skillTransfer * 100}% · 경험 연관 {c.readiness.weights.experience * 100}% · 학습 시간 {c.readiness.weights.learningTime * 100}% · 격차·경력 {c.readiness.weights.gap * 100}%. 사용자 응답 기반.</li>
          <li><b>근거 충실도</b>: 커버리지 {c.evidence.weights.coverage * 100}% · 출처 최신성 {c.evidence.weights.recency * 100}% · 국내 데이터 범위 {c.evidence.weights.scope * 100}%.</li>
          <li><b>추천 적합도</b>: 기술 {c.match.weights.skill * 100}% · 업무 {c.match.weights.task * 100}% · 관심 {c.match.weights.interest * 100}% · 목표 {c.match.weights.goal * 100}%.</li>
          <li><b>고용 수요 전망·직업 소멸 확률</b>: 신뢰할 자료를 수록하지 않아 표시하지 않음.</li>
        </ul>
      </section>
      <section className="card">
        <div className="h-sm">업무 유형 루브릭 (자체 추정, 1~5점)</div>
        <p className="tiny">노출도 = 100 × (표준화+디지털)/2 × (1 − {c.exposure.humanDampening} × 사람 중심 요인)</p>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', fontSize: 12, borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ color: 'var(--sub)', textAlign: 'left' }}>
                <th style={{ padding: 6 }}>업무 유형</th><th>표준</th><th>디지털</th><th>판단</th><th>현장</th><th>대면</th><th>책임</th><th>노출</th>
              </tr>
            </thead>
            <tbody>
              {TASK_CATEGORIES.map((t) => (
                <tr key={t.id} style={{ borderTop: '1px solid var(--line)' }}>
                  <td style={{ padding: 6 }}>{t.label}</td><td>{t.standardization}</td><td>{t.digitalInfo}</td><td>{t.humanJudgment}</td><td>{t.physicalPresence}</td><td>{t.socialInteraction}</td><td>{t.accountability}</td><td><b>{categoryExposure(t)}</b></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="card">
        <div className="h-sm">출처와 사용권 상태</div>
        {SOURCES.map((s) => (
          <div key={s.id} className="list-row" style={{ alignItems: 'flex-start' }}>
            <div>
              <div style={{ fontSize: 13, fontWeight: 600 }}>{s.publisher}</div>
              <div className="tiny">{s.title}{s.publishedAt ? ` (${s.publishedAt})` : ''}</div>
              <div className="tiny">
                {s.referenceOnly ? '참고 링크만 제공' : '자체 데이터'} · 상업적 이용 {s.commercialUseAllowed === true ? '허용' : s.commercialUseAllowed === false ? '불가' : '확인 중'}
              </div>
            </div>
          </div>
        ))}
      </section>
    </Screen>
  );
}

export function PrivacyScreen() {
  useDocumentTitle('개인정보 안내');
  return (
    <Screen noNav>
      <TopBar title="데이터 활용 및 개인정보 안내" fallback="/home" />
      <section className="card">
        <ul className="cap" style={{ paddingLeft: 18, lineHeight: 1.85, margin: 0 }}>
          <li>AI직업팔자는 회원가입·로그인·결제 없이 무료로 이용할 수 있어요.</li>
          <li>생년월일·출생시간·성별·주민등록번호·정확한 주소·회사 내부 정보는 받지 않아요.</li>
          <li>입력한 직무·업무·역량과 분석 결과는 이 기기의 저장 공간(브라우저/앱 내부)에만 저장되며 서버로 전송되지 않아요.</li>
          <li>분석 완료·결과 저장·공유 행동이 일어났다는 기록만 토스 통계로 보내요. 토스가 정한 익명 키가 함께 전달되고, 입력한 내용은 넣지 않아요. 리뷰 요청 횟수와 시각은 이 기기에만 저장해요.</li>
          <li>업무 설명에 고객사명·프로젝트명·보안 정보를 적지 마세요.</li>
          <li>AI 문장 보강은 기본적으로 꺼져 있어요. 켜고 동의한 경우에만 비식별 구조 데이터(업무 유형·비중·경력 구간)를 전송해요.</li>
          <li>공유 이미지·PDF에는 이름·연락처·소득 정보를 넣지 않아요.</li>
          <li>마이페이지에서 결과 삭제, 전체 데이터 삭제, JSON 백업·복원을 할 수 있어요.</li>
          <li>결과는 진로 참고 정보이며 채용·소득·고용 안정성을 보장하지 않아요. 직업 소멸 확률은 추정하지 않아요.</li>
        </ul>
      </section>
      <button type="button" className="btn btn-dark" style={{ marginTop: 16 }} onClick={() => navigate('/about')}>
        데이터 출처·분석 방법 보기
      </button>
    </Screen>
  );
}
