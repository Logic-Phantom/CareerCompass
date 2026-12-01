import { ArrowRight, ChevronRight, FileText, Lock, Sparkles } from 'lucide-react';
import { CompassStar, MountainScene, Wordmark } from '../components/Brand';
import { WEATHER, WeatherIcon } from '../components/Charts';
import { navigate } from '../app/router';
import { Screen, latestReportId, useDocumentTitle } from '../app/ui';
import { storage } from '../services/storage';
import { LEVEL_LABEL } from '../domain/report';

/* 01. 스플래시 & 온보딩 */
export function Splash() {
  useDocumentTitle('시작');
  return (
    <div className="splash">
      <MountainScene />
      <div className="inner">
        <CompassStar size={64} tone="light" />
        <Wordmark light size="lg" />
        <p className="copy">
          지금의 경력을 분석하고,
          <br />
          미래의 방향을 발견하다.
        </p>
        <div className="bottom">
          <button
            type="button"
            className="btn btn-ghost-light"
            style={{ maxWidth: 280 }}
            onClick={() => {
              storage.setOnboarded();
              navigate('/start');
            }}
          >
            시작하기 <ArrowRight size={16} />
          </button>
          <span style={{ fontSize: 11, opacity: 0.75 }}>AI 시대에 함께하는 나만의 커리어 분석</span>
        </div>
      </div>
    </div>
  );
}

/* 02. 시작(로그인 대체) — 가입·결제 없이 바로 체험 */
export function Start() {
  useDocumentTitle('시작하기');
  const hasSaved = storage.listEntries().length > 0;
  return (
    <div className="start">
      <CompassStar size={56} />
      <Wordmark />
      <p style={{ marginTop: 26, color: 'var(--ink-2)', fontSize: 14, lineHeight: 1.7 }}>
        더 나은 내일을 위한
        <br />
        첫걸음을 시작하세요.
      </p>
      <div className="btns">
        <button type="button" className="btn btn-point" onClick={() => navigate('/input/1')}>
          <Sparkles size={16} /> 무료로 내 커리어 분석하기
        </button>
        <button type="button" className="btn btn-line" onClick={() => navigate('/sample')}>
          <FileText size={16} /> 샘플 결과서 보기
        </button>
        <button type="button" className="btn btn-line" onClick={() => navigate('/home')}>
          {hasSaved ? '저장된 결과 이어보기' : '둘러보기'}
        </button>
      </div>
      <p className="tiny" style={{ marginTop: 22, lineHeight: 1.7 }}>
        <Lock size={11} style={{ display: 'inline', verticalAlign: '-1px' }} /> 가입·결제 없이 무료로 이용해요. 입력 정보는 이 기기에만 저장됩니다.
        <br />
        <button type="button" className="btn-text" style={{ fontSize: 11 }} onClick={() => navigate('/privacy')}>
          데이터 활용 및 개인정보 안내
        </button>
      </p>
    </div>
  );
}

/* 03. 홈 */
export function HomeScreen() {
  useDocumentTitle('홈');
  const entries = storage.listEntries();
  const latest = entries[0];
  const settings = storage.getSettings();
  const lvl = latest?.report.restructuringPressure.level ?? 'undetermined';
  const w = WEATHER[lvl];
  const name = settings.nickname || (latest && !latest.report.isSample ? '' : '');
  return (
    <Screen tab="home" wide>
      <header className="row between" style={{ marginBottom: 20, alignItems: 'flex-start' }}>
        <div>
          <h1 className="h-lg">
            안녕하세요{name ? `, ${name}님` : ''},
            <br />
            오늘도 좋은 하루예요!
          </h1>
        </div>
        <button type="button" aria-label="마이페이지" onClick={() => navigate('/my')} style={{ border: 0, background: 'var(--ink)', borderRadius: '50%', width: 36, height: 36, display: 'grid', placeItems: 'center' }}>
          <CompassStar size={24} tone="gold" ring={false} />
        </button>
      </header>

      <div className="desk-2">
        <div>
          <section className="card warm" aria-label="나의 커리어 날씨">
            <div className="row between">
              <div>
                <div className="h-sm">나의 커리어 날씨</div>
                <span className={`badge ${latest ? (lvl === 'undetermined' ? 'gray' : lvl) : 'gray'}`} style={{ marginTop: 12 }}>
                  {latest ? w.label : '관측 전'}
                </span>
                <p className="cap" style={{ marginTop: 10 }}>
                  {latest ? `업무 재편 압력 ${LEVEL_LABEL[lvl]} · ${w.desc}` : '지금부터 분석해보세요!'}
                </p>
              </div>
              <div style={{ position: 'relative' }}>
                <CompassStar size={92} tone="gold" />
              </div>
            </div>
          </section>
          <button type="button" className="btn btn-dark" style={{ marginTop: 16 }} onClick={() => navigate('/input/1')}>
            {latest ? '다시 분석하기' : '지금 분석하기'} <ArrowRight size={16} />
          </button>
          {!latest && (
            <button type="button" className="btn btn-line" style={{ marginTop: 10 }} onClick={() => navigate('/sample')}>
              샘플 결과서 먼저 보기
            </button>
          )}
        </div>

        <section aria-label="직업의 현재 위치">
          <div className="section-title" style={{ marginTop: 22 }}>
            <h2>직업의 현재 위치</h2>
            {latest && (
              <button type="button" className="more" onClick={() => navigate(`/r/${latest.report.id}`)}>
                자세히 <ChevronRight size={14} />
              </button>
            )}
          </div>
          <div className="card">
            {latest ? (
              <>
                <div className="row between">
                  <div>
                    <div className="h-sm">{latest.report.profileSummary.role}</div>
                    <div className="tiny" style={{ marginTop: 2 }}>
                      {new Date(latest.report.generatedAt).toLocaleDateString('ko-KR')} 분석 {latest.report.isSample && '· 샘플'}
                    </div>
                  </div>
                  <WeatherIcon level={lvl} size={34} />
                </div>
                <p className="cap" style={{ margin: '12px 0' }}>
                  {latest.report.summaryLines[0]}
                </p>
                <div className="grid-4" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}>
                  {[
                    ['업무 노출도', latest.report.exposure.value],
                    ['전환 준비도', latest.report.transitionReadiness.value],
                    ['근거 충실도', latest.report.evidenceQuality.value],
                  ].map(([k, v]) => (
                    <div key={k as string} className="metric-cell" style={{ background: '#f6f4f0' }}>
                      <div className="lbl" style={{ minHeight: 0 }}>{k}</div>
                      <div className="val num">{v ?? '—'}</div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <>
                <p className="cap" style={{ margin: 0 }}>
                  최근 분석 결과가 없어요. 직무와 실제 업무를 입력하면 AI 업무 노출도, 추천 직업, 로드맵을 한 번에 보여드려요.
                </p>
                <div className="grid-4" style={{ gridTemplateColumns: 'repeat(3,1fr)', marginTop: 14 }}>
                  {['업무 노출도', '추천 직업', '로드맵'].map((k) => (
                    <div key={k} className="metric-cell" style={{ background: '#f6f4f0' }}>
                      <div className="lbl" style={{ minHeight: 0 }}>{k}</div>
                      <div className="val num" style={{ color: 'var(--muted)' }}>—</div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
          <div className="card flat" style={{ marginTop: 12, background: 'transparent', borderStyle: 'dashed' }}>
            <p className="cap" style={{ margin: 0 }}>
              “사라질 직업을 맞히는 대신, 바뀔 업무를 먼저 준비합니다.”
            </p>
          </div>
        </section>
      </div>
      {entries.length > 1 && (
        <p className="tiny" style={{ marginTop: 18 }}>
          저장된 결과 {entries.length}개 · <button className="btn-text" style={{ fontSize: 11 }} type="button" onClick={() => navigate('/history')}>모두 보기</button>
        </p>
      )}
      {latestReportId() === undefined && <span className="sr-only">저장된 결과 없음</span>}
    </Screen>
  );
}
