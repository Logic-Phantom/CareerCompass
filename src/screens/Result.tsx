import { useMemo, useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Brain,
  Briefcase,
  ChevronRight,
  Cloud,
  Code2,
  FileText,
  Headphones,
  Image as ImageIcon,
  Info,
  LayoutTemplate,
  Link2,
  PenLine,
  RefreshCw,
  Server,
  Share2,
  Shield,
  ShieldCheck,
  Target,
  TrendingUp,
  Users,
  BarChart3,
  ClipboardList,
  Gauge as GaugeIcon,
  Scale,
} from 'lucide-react';
import type { CareerReport, Level3, MetricResult, RecommendationType, SavedEntry } from '../domain/models';
import { GOAL_LABEL, LEVEL_LABEL } from '../domain/report';
import { splitTasks } from '../domain/scoring';
import { SCORING_CONFIG } from '../domain/scoringConfig';
import { SOURCE_MAP } from '../data/sources';
import { OCCUPATION_MAP, type OccupationIcon } from '../data/occupations';
import { Bar, Donut, Gauge, Radar, WEATHER, WeatherIcon } from '../components/Charts';
import { CompassStar, MountainScene } from '../components/Brand';
import { navigate } from '../app/router';
import { Modal, Screen, TopBar, useDocumentTitle, useToast } from '../app/ui';
import { storage } from '../services/storage';
import { logEvent, openExternal, shareText } from '../services/platform';
import { exportPng } from '../services/exporter';
import { maybeRequestReview } from '../services/review';

export function useEntry(id: string): SavedEntry | undefined {
  return useMemo(() => storage.getEntry(id), [id]);
}

export function NotFound({ msg = '결과를 찾을 수 없어요.' }: { msg?: string }) {
  return (
    <Screen tab="analysis">
      <TopBar title="결과" fallback="/home" />
      <div className="card" style={{ textAlign: 'center' }}>
        <p>{msg}</p>
        <p className="cap">기기 저장 공간이 초기화되었을 수 있어요.</p>
        <button type="button" className="btn btn-dark" onClick={() => navigate('/input/1')}>
          새로 분석하기
        </button>
      </div>
    </Screen>
  );
}

export const levelClass = (l?: Level3 | 'undetermined') => (l && l !== 'undetermined' ? l : 'gray');

export function SampleNote({ report }: { report: CareerReport }) {
  if (!report.isSample) return null;
  return (
    <div className="sample-note" role="note">
      <Info size={14} style={{ flex: 'none', marginTop: 1 }} />
      <span>
        <b>샘플 · 화면 예시용</b> — 가상의 프로필로 계산한 결과예요. 실제 사용자 데이터나 측정값이 아닙니다.
      </span>
    </div>
  );
}

function MetricExplain({ m, open, onClose }: { m: MetricResult | null; open: boolean; onClose: () => void }) {
  if (!m) return null;
  return (
    <Modal open={open} onClose={onClose} title={m.label}>
      <p style={{ marginTop: 0 }}>{m.explanation}</p>
      <ul className="cap" style={{ paddingLeft: 18 }}>
        <li>상태: {m.status === 'sample' ? '샘플' : m.status === 'estimated' ? '규칙 기반 추정' : m.status === 'measured' ? '측정' : '데이터 부족'}</li>
        {m.coverage !== undefined && <li>평가 커버리지: {m.coverage}%</li>}
        {m.confidence && <li>신뢰도: {LEVEL_LABEL[m.confidence]}</li>}
      </ul>
      {m.breakdown && (
        <div className="stack" style={{ gap: 8, margin: '12px 0' }}>
          {m.breakdown.map((b) => (
            <div key={b.label}>
              <div className="row between cap">
                <span>
                  {b.label} (가중치 {Math.round(b.weight * 100)}%)
                </span>
                <b className="num">{b.value}</b>
              </div>
              <Bar value={b.value} thin />
            </div>
          ))}
        </div>
      )}
      {m.sourceIds.length > 0 && (
        <>
          <div className="h-sm" style={{ marginTop: 14 }}>
            근거 출처
          </div>
          <ul className="cap" style={{ paddingLeft: 18 }}>
            {m.sourceIds.map((id) => (
              <li key={id}>{SOURCE_MAP[id]?.publisher} — {SOURCE_MAP[id]?.title}</li>
            ))}
          </ul>
        </>
      )}
      <button type="button" className="btn btn-line" onClick={() => navigate('/about')}>
        산정 방식 전체 보기
      </button>
    </Modal>
  );
}

/** 결과를 저장·공유했을 때 한 번 부른다(샘플 결과 제외). */
function markKept(r: CareerReport) {
  if (r.isSample) return;
  void logEvent('result_kept');
  void maybeRequestReview();
}

/** 결과 첫 화면과 저장 화면이 함께 쓰는 공유. 직무명은 설정에서 켠 경우에만 넣고, 소득은 넣지 않는다. */
async function shareReport(r: CareerReport, toast: (msg: string) => void) {
  const role = storage.getSettings().showRoleInShare ? `${r.profileSummary.role} · ` : '';
  const text = `[AI직업팔자] ${role}AI 업무 노출도 ${r.exposure.value ?? '미평가'}/100, 추천 방향: ${r.occupationRecommendations[0]?.name ?? '-'}${r.isSample ? ' (샘플)' : ''}`;
  try {
    const x = await shareText(text);
    toast(x === 'copied' ? '공유 문구를 복사했어요.' : '공유 창을 열었어요.');
    if (x === 'shared') markKept(r);
  } catch {
    toast('공유하지 못했어요. 다시 시도해 주세요.');
  }
}

/* ================= 05. 분석 결과 요약 ================= */
export function ResultSummary({ id }: { id: string }) {
  const e = useEntry(id);
  useDocumentTitle('분석 결과');
  const toast = useToast();
  const [explain, setExplain] = useState<MetricResult | null>(null);
  if (!e) return <NotFound />;
  const r = e.report;
  const cells: { m: MetricResult; Icon: typeof Brain; label: string; text?: string }[] = [
    { m: r.exposure, Icon: Brain, label: 'AI 업무\n노출도' },
    { m: r.restructuringPressure, Icon: RefreshCw, label: '업무 재편\n압력', text: LEVEL_LABEL[r.restructuringPressure.level ?? 'undetermined'] },
    { m: r.transitionReadiness, Icon: TrendingUp, label: '개인 전환\n준비도' },
    { m: r.evidenceQuality, Icon: ShieldCheck, label: '근거\n충실도' },
  ];
  const sections = [
    { to: 'weather', t: '직업 변화 기상도', d: '3·5·10년 시나리오', Icon: Cloud },
    { to: 'tasks', t: '업무별 AI 노출도', d: '노출 업무와 사람 중심 업무', Icon: BarChart3 },
    { to: 'jobs', t: '유망 직업 추천', d: `TOP ${r.occupationRecommendations.length}`, Icon: Target },
    { to: 'roadmap', t: '나의 커리어 항로', d: '1개월~3년 실행 계획', Icon: ClipboardList },
    { to: 'compare', t: '미래 직업 시뮬레이션', d: '유지·전환·변경 비교', Icon: Scale },
    { to: 'save', t: '결과서 저장·공유', d: 'PDF · 이미지', Icon: FileText },
  ];
  return (
    <Screen tab="analysis" wide>
      <TopBar title={<>당신의 <span>커리어 명식</span></>} fallback="/home" right={r.isSample ? <span className="badge sample">샘플</span> : undefined} />
      <p className="lead">지금까지의 경험과 업무 구성을 바탕으로 당신의 커리어를 분석했습니다.</p>
      <SampleNote report={r} />
      <div className="desk-2">
        <div>
          <section className="card" aria-label="AI 업무 노출도">
            <Gauge value={r.exposure.value} />
            <div style={{ textAlign: 'center', marginTop: 4 }}>
              <div className="h-sm">AI 업무 노출도</div>
              <div className="tiny">
                평가 커버리지 {r.exposure.coverage ?? 0}% · {r.exposure.status === 'sample' ? '샘플' : '규칙 기반 추정'}
              </div>
              <button type="button" className="btn btn-line btn-sm" style={{ marginTop: 10, height: 30 }} onClick={() => setExplain(r.exposure)}>
                자세히 보기
              </button>
            </div>
            <hr className="divider" />
            <div className="grid-4">
              {cells.map(({ m, Icon, label, text }) => (
                <button key={m.label} type="button" className="metric-cell" style={{ border: 0, background: 'none' }} onClick={() => setExplain(m)}>
                  <div className="ico">
                    <Icon size={15} strokeWidth={1.6} />
                  </div>
                  <div className="lbl" style={{ whiteSpace: 'pre-line' }}>{label}</div>
                  <div className="val num" style={text ? { fontSize: 14 } : undefined}>
                    {text ?? (m.value !== undefined ? m.value : <small>판단 유보</small>)}
                  </div>
                </button>
              ))}
            </div>
            <p className="tiny" style={{ margin: '10px 0 0', textAlign: 'center' }}>
              직업 소멸 확률: {r.disappearanceProbability.explanation}
            </p>
          </section>
          <div className="row keep-row">
            <button type="button" className="btn btn-dark" onClick={() => navigate(`/r/${r.id}/save`)}>
              <ImageIcon size={16} /> 이미지로 저장
            </button>
            <button type="button" className="btn btn-line" onClick={() => void shareReport(r, toast)}>
              <Share2 size={16} /> 공유하기
            </button>
          </div>
          <section className="card warm" aria-label="한눈에 보는 결과">
            <div className="h-sm" style={{ marginBottom: 10 }}>한눈에 보는 결과</div>
            <div className="row" style={{ alignItems: 'flex-start' }}>
              <div className="icon-circle">
                <WeatherIcon level={r.restructuringPressure.level ?? 'undetermined'} size={20} />
              </div>
              <ul style={{ margin: 0, paddingLeft: 16, fontSize: 13, lineHeight: 1.65 }}>
                {r.summaryLines.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            </div>
          </section>
        </div>
        <div>
          <section className="card" aria-label="커리어 명식">
            <div className="row between">
              <div className="h-sm">나의 커리어 명식</div>
              <span className="tiny">사용자 응답 기반</span>
            </div>
            <div className="row" style={{ justifyContent: 'center' }}>
              <Radar data={r.archetype.radar} size={210} />
            </div>
            <p style={{ margin: '4px 0 6px', fontWeight: 700, textAlign: 'center' }}>당신은 ‘{r.archetype.title}’입니다.</p>
            <p className="cap" style={{ margin: 0 }}>{r.narrative}</p>
            {r.aiProvider === 'remote' && <p className="tiny">이 문장은 AI가 생성했습니다(점수에는 영향 없음).</p>}
          </section>
          <nav className="card" aria-label="상세 분석" style={{ padding: '4px 18px' }}>
            {sections.map(({ to, t, d, Icon }) => (
              <button key={to} type="button" className="list-btn" onClick={() => navigate(`/r/${r.id}/${to}`)}>
                <Icon size={18} strokeWidth={1.6} />
                <span className="grow">
                  {t}
                  <span className="tiny" style={{ display: 'block' }}>{d}</span>
                </span>
                <ChevronRight size={16} color="#aaa" />
              </button>
            ))}
          </nav>
        </div>
      </div>
      <div className="row" style={{ marginTop: 16 }}>
        <button type="button" className="btn btn-dark" onClick={() => navigate(`/r/${r.id}/report`)}>
          상세 리포트 보기
        </button>
        <button type="button" className="btn btn-line" onClick={() => navigate('/input/1')}>
          다시 분석
        </button>
      </div>
      <MetricExplain m={explain} open={!!explain} onClose={() => setExplain(null)} />
    </Screen>
  );
}

/* ================= 06. 직업 변화 기상도 ================= */
export function WeatherScreen({ id }: { id: string }) {
  const e = useEntry(id);
  useDocumentTitle('직업 변화 기상도');
  if (!e) return <NotFound />;
  const r = e.report;
  const lvl = r.restructuringPressure.level ?? 'undetermined';
  const w = WEATHER[lvl];
  return (
    <Screen tab="analysis">
      <TopBar title="직업 변화 기상도" fallback={`/r/${id}`} right={<span className="tiny">기준 {r.dataAsOf}</span>} />
      <SampleNote report={r} />
      <section className="card">
        <div className="cap">현재 직업의 전망</div>
        <div className="row" style={{ marginTop: 12 }}>
          <WeatherIcon level={lvl} size={56} />
          <div>
            <div className="h-lg">{w.label}</div>
            <div className="cap">{w.desc}</div>
          </div>
        </div>
        <p className="tiny" style={{ marginBottom: 0 }}>
          업무 재편 압력 {LEVEL_LABEL[lvl]} · {r.restructuringPressure.explanation}
        </p>
      </section>
      <div className="section-title">
        <h2>향후 10년 시나리오</h2>
        <span className="tiny">AI 도입 속도 가정값 기반</span>
      </div>
      <section className="card">
        {r.scenarios.map((s) => (
          <div key={s.horizonYears} style={{ marginBottom: 16 }}>
            <div className="row between">
              <span className="h-sm num">
                {s.year}년 <span className="tiny">({s.horizonYears}년 후)</span>
              </span>
              <span className="cap num">
                기준 {s.values.baseline}/100
              </span>
            </div>
            <div style={{ margin: '6px 0' }}>
              <Bar value={s.values.baseline} />
            </div>
            <div className="row between tiny">
              <span>{s.note}</span>
              <span className="num">
                가속 {s.values.accelerated} · 지연 {s.values.delayed}
              </span>
            </div>
          </div>
        ))}
        <p className="tiny" style={{ margin: 0 }}>
          값 = 현재 AI 업무 노출도 × 시나리오별 도입 가정({Object.entries(SCORING_CONFIG.scenarioAdoption.baseline).map(([k, v]) => `${k}년 ${Math.round(v * 100)}%`).join(', ')}).
          ‘업무 방식이 바뀌는 정도’를 가늠하는 지표이며 일자리 감소율·소멸 확률이 아닙니다.
        </p>
      </section>
      <section className="card tint">
        <div className="h-sm">고용 수요 전망</div>
        <p className="cap" style={{ marginBottom: 8 }}>{r.employmentOutlook.explanation}</p>
        <SourceLinks ids={r.employmentOutlook.sourceIds} />
      </section>
    </Screen>
  );
}

export function SourceLinks({ ids }: { ids: string[] }) {
  const toast = useToast();
  return (
    <div className="chips">
      {ids
        .map((i) => SOURCE_MAP[i])
        .filter((s) => s && s.url.startsWith('http'))
        .map((s) => (
          <button
            key={s.id}
            type="button"
            className="chip"
            onClick={async () => {
              const r = await openExternal(s.url);
              if (r === 'copied') toast('링크를 복사했어요. 브라우저에서 열어주세요.');
            }}
          >
            <Link2 size={12} /> {s.publisher}
          </button>
        ))}
    </div>
  );
}

/* ================= 07. 업무별 AI 노출도 ================= */
export function TasksScreen({ id }: { id: string }) {
  const e = useEntry(id);
  useDocumentTitle('업무별 AI 노출도');
  const [open, setOpen] = useState<string | null>(null);
  if (!e) return <NotFound />;
  const r = e.report;
  const { exposed, human, unevaluated } = splitTasks(r.taskAssessments);
  return (
    <Screen tab="analysis">
      <TopBar title="업무별 AI 노출도" fallback={`/r/${id}`} />
      <p className="lead">입력한 업무 중 AI가 보조·자동화하기 쉬운 정도입니다.</p>
      <SampleNote report={r} />
      <section className="card">
        <div className="row">
          <Donut value={r.exposure.value} />
          <div>
            <div className="h-md">전체 업무</div>
            <div className="h-md">AI 노출도</div>
            <div className="tiny" style={{ marginTop: 4 }}>
              평가 커버리지 {r.exposure.coverage}% · 업무 비중 가중 평균
            </div>
          </div>
        </div>
        <hr className="divider" />
        {exposed.map((t) => (
          <div key={t.taskId} style={{ marginBottom: 14 }}>
            <button type="button" onClick={() => setOpen(open === t.taskId ? null : t.taskId)} style={{ all: 'unset', cursor: 'pointer', width: '100%' }} aria-expanded={open === t.taskId}>
              <div className="row between" style={{ fontSize: 13 }}>
                <span>
                  {t.label} <span className="tiny">· 비중 {t.userTimeShare}%</span>
                </span>
                <b className="num">{t.aiExposureScore}%</b>
              </div>
              <div style={{ marginTop: 6 }}>
                <Bar value={t.aiExposureScore} />
              </div>
            </button>
            {open === t.taskId && (
              <p className="tiny" style={{ margin: '8px 0 0', lineHeight: 1.6 }}>
                {t.rationale} (신뢰도 {LEVEL_LABEL[t.confidence]})
              </p>
            )}
          </div>
        ))}
        {unevaluated.map((t) => (
          <div key={t.taskId} className="row between" style={{ fontSize: 13, marginBottom: 10, color: 'var(--muted)' }}>
            <span>
              {t.label} · 비중 {t.userTimeShare}%
            </span>
            <span className="badge gray">미평가</span>
          </div>
        ))}
      </section>
      <section className="card warm">
        <div className="h-sm">핵심 포인트</div>
        <p className="cap" style={{ marginBottom: 0 }}>
          {exposed[0] ? `‘${exposed[0].label}’ 업무의 자동화 노출도가 높게 평가되었습니다. 다만 이는 직업 소멸 확률이 아닙니다. ` : ''}
          당신의 경험 중 AI가 대신하기 어려운 부분부터 찾아봅니다.
        </p>
      </section>
      <div className="section-title">
        <h2>사람의 판단·현장성·책임이 중요한 업무</h2>
      </div>
      <section className="card">
        {human.slice(0, 4).map((t) => (
          <div key={t.taskId} className="list-row">
            <div className="icon-circle">
              <Users size={18} />
            </div>
            <div style={{ flex: 1 }}>
              <div className="h-sm">{t.label}</div>
              <div className="tiny">
                판단 {t.humanJudgmentNeed}/5 · 현장 {t.physicalPresenceNeed}/5 · 대면 {t.socialInteractionNeed}/5 · 책임 {t.accountabilityNeed}/5
              </div>
            </div>
          </div>
        ))}
      </section>
    </Screen>
  );
}

/* ================= 08. 유망 직업 추천 ================= */
const OCC_ICON: Record<OccupationIcon, typeof Server> = {
  server: Server, brain: Brain, cloud: Cloud, chart: BarChart3, clipboard: ClipboardList, shield: Shield, code: Code2,
  users: Users, pen: PenLine, layout: LayoutTemplate, headset: Headphones, briefcase: Briefcase,
};
export const TYPE_LABEL: Record<RecommendationType, string> = { expand: '경력 확장형', adjacent: '인접 전환형', new: '신규 탐색형' };

export function JobsScreen({ id }: { id: string }) {
  const e = useEntry(id);
  useDocumentTitle('유망 직업 추천');
  const [tab, setTab] = useState<'all' | RecommendationType>('all');
  const [sel, setSel] = useState<string | null>(null);
  const toast = useToast();
  if (!e) return <NotFound />;
  const r = e.report;
  const list = r.occupationRecommendations.filter((x) => tab === 'all' || x.type === tab);
  const cur = r.occupationRecommendations.find((x) => x.occupationId === sel);
  return (
    <Screen tab="analysis">
      <TopBar title="당신에게 맞는 다음 직업" fallback={`/r/${id}`} />
      <p className="lead">현재 경력과 역량을 바탕으로 추천하는 다음 목적지입니다.</p>
      <SampleNote report={r} />
      <div className="tabs" role="tablist">
        {(['all', 'expand', 'adjacent', 'new'] as const).map((t) => (
          <button key={t} type="button" role="tab" className="chip" aria-pressed={tab === t} aria-selected={tab === t} onClick={() => setTab(t)}>
            {t === 'all' ? '전체' : TYPE_LABEL[t]}
          </button>
        ))}
      </div>
      {list.length === 0 && <p className="cap">이 유형의 추천이 없어요.</p>}
      {list.map((x) => {
        const rank = r.occupationRecommendations.indexOf(x) + 1;
        const Icon = OCC_ICON[OCCUPATION_MAP[x.occupationId]?.icon ?? 'briefcase'];
        return (
          <button key={x.occupationId} type="button" className="card rec" style={{ width: '100%', textAlign: 'left', display: 'flex', marginBottom: 10 }} onClick={() => setSel(x.occupationId)}>
            <div className="icon-circle">
              <Icon size={18} strokeWidth={1.6} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div className="h-sm">
                {rank}위 {x.name}
              </div>
              <div className="meta">{x.tags.join(' | ')}</div>
              <div className="tiny" style={{ marginTop: 6 }}>
                {TYPE_LABEL[x.type]} · 진입 난이도 {LEVEL_LABEL[x.entryDifficulty]}
              </div>
            </div>
            <div className="fit">
              적합도
              <b className="num">{x.fitScore}%</b>
            </div>
          </button>
        );
      })}
      <p className="tiny">적합도는 기술 일치·업무 연관·관심·목표를 합산한 점수로, 취업 성공·연봉 상승 확률이 아닙니다.</p>
      <Modal open={!!cur} onClose={() => setSel(null)} title={cur?.name ?? ''}>
        {cur && (
          <div className="stack" style={{ gap: 14 }}>
            <div className="row">
              <span className="badge">{TYPE_LABEL[cur.type]}</span>
              <span className={`badge ${cur.entryDifficulty}`}>진입 난이도 {LEVEL_LABEL[cur.entryDifficulty]}</span>
            </div>
            <Block title="추천 이유">
              <ul style={{ margin: 0, paddingLeft: 18 }}>{cur.reasons.map((s) => <li key={s}>{s}</li>)}</ul>
            </Block>
            <Block title="활용 가능한 역량">{cur.transferableSkills.join(', ') || '—'}</Block>
            <Block title="부족한 역량">{cur.missingSkills.join(', ') || '없음'}</Block>
            <Block title="준비 기간(추정)">
              약 {cur.prepMonths.min}~{cur.prepMonths.max}개월 <span className="tiny">— {cur.prepMonths.basis}</span>
            </Block>
            <Block title="AI 업무 노출도(직무 기준)">
              {cur.aiExposure}/100 <span className="tiny">— {cur.aiExposureBasis}</span>
            </Block>
            <Block title="추천 적합도 산식">
              {cur.fitBreakdown.map((b) => (
                <div key={b.label} className="row between cap">
                  <span>
                    {b.label} × {Math.round(b.weight * 100)}%
                  </span>
                  <b className="num">{b.value}</b>
                </div>
              ))}
            </Block>
            <Block title="첫 번째 실행 과제">{cur.firstAction}</Block>
            <Block title="산업 전망 출처">
              <SourceLinks ids={cur.outlookSourceIds} />
            </Block>
            <button
              type="button"
              className="btn btn-dark"
              onClick={() => {
                setSel(null);
                navigate(`/r/${id}/roadmap`);
                toast('로드맵에서 실행 계획을 확인하세요.');
              }}
            >
              로드맵 보기
            </button>
          </div>
        )}
      </Modal>
    </Screen>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <div className="h-sm" style={{ marginBottom: 4 }}>
        {title}
      </div>
      <div style={{ fontSize: 13.5, color: 'var(--ink-2)' }}>{children}</div>
    </div>
  );
}

/* ================= 09. 커리어 로드맵 ================= */
export function RoadmapScreen({ id }: { id: string }) {
  const e = useEntry(id);
  useDocumentTitle('나의 커리어 항로');
  const toast = useToast();
  const [checks, setChecks] = useState<Record<string, boolean>>(e?.checks ?? {});
  const [res, setRes] = useState(false);
  if (!e) return <NotFound />;
  const r = e.report;
  const hours = r.profileSummary.weeklyLearningHours || 1;
  const toggle = (k: string) => {
    const next = { ...checks, [k]: !checks[k] };
    setChecks(next);
    storage.updateChecks(r.id, next);
  };
  const doneCount = r.roadmap.filter((x) => checks[x.id]).length;
  return (
    <Screen tab="roadmap">
      <TopBar title="나의 커리어 항로" fallback={`/r/${id}`} />
      <p className="lead">
        주 {r.profileSummary.weeklyLearningHours}시간 학습 기준으로 구성한 단계별 실행 계획입니다. ({doneCount}/{r.roadmap.length} 완료)
      </p>
      <SampleNote report={r} />
      <div className="timeline">
        {r.roadmap.map((it) => (
          <div key={it.id} className={`tl-item${checks[it.id] ? ' done' : ''}`}>
            <div className="card" style={{ padding: 14 }}>
              <div className="row between">
                <p className="tl-period">{it.periodLabel}</p>
                <span className="tiny num">
                  약 {it.estimatedHours}시간 · 주 {hours}시간이면 {Math.max(1, Math.ceil(it.estimatedHours / hours))}주
                </span>
              </div>
              <div className="h-sm" style={{ fontWeight: 600 }}>{it.title}</div>
              <p className="tiny" style={{ margin: '4px 0 8px', lineHeight: 1.6 }}>{it.why}</p>
              <div className="tiny" style={{ marginBottom: 8 }}>완료 기준: {it.doneCriteria}</div>
              <div className="row between">
                <label className="check">
                  <input type="checkbox" checked={!!checks[it.id]} onChange={() => toggle(it.id)} /> 완료
                </label>
                {it.resource && (
                  <button
                    type="button"
                    className="btn btn-line btn-sm"
                    style={{ height: 30, fontSize: 12 }}
                    onClick={async () => {
                      const x = await openExternal(it.resource!.url);
                      if (x === 'copied') toast('학습 자료 링크를 복사했어요.');
                    }}
                  >
                    <BookOpen size={13} /> 자료
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
      <button type="button" className="btn btn-dark" onClick={() => setRes(true)}>
        추천 학습 자료 보기
      </button>
      <Modal open={res} onClose={() => setRes(false)} title="무료 학습 자료">
        <p className="cap" style={{ marginTop: 0 }}>유료 강의 대신 공식 문서·무료 과정을 우선 추천해요.</p>
        {[...new Map(r.roadmap.filter((x) => x.resource).map((x) => [x.resource!.url, x.resource!])).values()].map((s) => (
          <button
            key={s.url}
            type="button"
            className="list-btn"
            onClick={async () => {
              const x = await openExternal(s.url);
              if (x === 'copied') toast('링크를 복사했어요.');
            }}
          >
            <BookOpen size={16} />
            <span className="grow">
              {s.label}
              <span className="tiny" style={{ display: 'block' }}>{s.url.replace(/^https:\/\//, '')}</span>
            </span>
          </button>
        ))}
      </Modal>
    </Screen>
  );
}

/* ================= 10. 미래 직업 시뮬레이션 ================= */
export function CompareScreen({ id }: { id: string }) {
  const e = useEntry(id);
  useDocumentTitle('미래 직업 시뮬레이션');
  const [detail, setDetail] = useState(false);
  if (!e) return <NotFound />;
  const r = e.report;
  const L = (l: Level3) => LEVEL_LABEL[l];
  return (
    <Screen tab="analysis">
      <TopBar title="미래 직업 시뮬레이션" fallback={`/r/${id}`} />
      <p className="lead">현재 직무 유지 / 전환 / 변경 중 나에게 가장 유리한 경로를 확인하세요.</p>
      <SampleNote report={r} />
      <div className="cmp">
        {r.comparison.map((c) => (
          <div key={c.key} className={`cmp-col${c.recommended ? ' on' : ''}`}>
            <h3>{c.title}</h3>
            <div className="tiny" style={{ minHeight: 30 }}>{c.occupationName}</div>
            <div>
              <div className="k">안정성</div>
              <div className="v">{L(c.stability)}</div>
            </div>
            <div>
              <div className="k">성장 가능성</div>
              <div className="v">{L(c.growth)}</div>
            </div>
            <div>
              <div className="k">AI 업무 노출</div>
              <div className="v num">{c.aiExposure ?? '—'}</div>
            </div>
            <div>
              <div className="k">진입 난이도</div>
              <div className="v">{L(c.difficulty)}</div>
            </div>
            <div style={{ borderTop: '1px solid var(--line)', paddingTop: 8 }}>
              <div className="k">적합도</div>
              <div className="v num">{c.fitScore !== undefined ? `${c.fitScore}%` : '현재 직무'}</div>
            </div>
            {c.recommended && <span className="badge dark" style={{ alignSelf: 'center' }}>추천</span>}
          </div>
        ))}
      </div>
      <p className="tiny">
        ‘추천’은 입력한 커리어 방향({GOAL_LABEL[r.profileSummary.goal]})과 적합도를 기준으로 표시합니다. 안정성은 AI 업무 노출도의 역수로 본 상대 지표입니다.
      </p>
      <button type="button" className="btn btn-dark" style={{ marginTop: 10 }} onClick={() => setDetail(true)}>
        상세 비교 보기
      </button>
      <Modal open={detail} onClose={() => setDetail(false)} title="경로별 상세 비교">
        {r.comparison.map((c) => (
          <div key={c.key} className="list-row" style={{ alignItems: 'flex-start' }}>
            <div className="icon-circle">
              <GaugeIcon size={18} />
            </div>
            <div>
              <div className="h-sm">
                {c.title} {c.recommended && <span className="badge dark">추천</span>}
              </div>
              <div className="cap">{c.occupationName}</div>
              <p className="tiny" style={{ margin: '4px 0 0' }}>{c.summary}</p>
            </div>
          </div>
        ))}
      </Modal>
    </Screen>
  );
}

/* ================= 11. 결과서 저장 ================= */
export function SaveScreen({ id }: { id: string }) {
  const e = useEntry(id);
  useDocumentTitle('결과서 저장');
  const toast = useToast();
  const [ratio, setRatio] = useState<'4:5' | '1:1'>('4:5');
  const [busy, setBusy] = useState(false);
  const [help, setHelp] = useState(false);
  if (!e) return <NotFound />;
  const r = e.report;
  const showRole = storage.getSettings().showRoleInShare;
  const onKept = () => markKept(r);
  const savePng = async () => {
    const el = document.getElementById('share-card');
    if (!el) return;
    setBusy(true);
    try {
      toast(await exportPng(el, ratio));
      onKept();
    } catch (err) {
      toast(err instanceof Error ? err.message : '이미지 저장에 실패했어요.');
      setHelp(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen tab="saved">
      <TopBar title="결과서 저장" fallback={`/r/${id}`} />
      <div className="cover-card">
        <MountainScene variant="cover" />
        <div style={{ textAlign: 'center', marginBottom: 'auto', paddingTop: 22 }}>
          <div style={{ fontSize: 20, fontWeight: 700 }}>나의 커리어 명식</div>
          <div style={{ fontSize: 12, opacity: 0.85 }}>{new Date(r.generatedAt).toLocaleDateString('ko-KR')}</div>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <CompassStar size={22} tone="light" ring={false} />
          <b>AI직업팔자</b>
        </div>
        <div style={{ fontSize: 12, opacity: 0.85, marginTop: 4 }}>AI직업팔자에서 제공하는 맞춤형 커리어 분석 결과서입니다.{r.isSample && ' (샘플)'}</div>
      </div>
      <div className="stack" style={{ marginTop: 16, gap: 10 }}>
        <button type="button" className="btn btn-line" onClick={() => navigate(`/r/${id}/report?pdf=1`)}>
          <FileText size={16} /> PDF 저장하기
        </button>
        <button type="button" className="btn btn-line" disabled={busy} onClick={() => void savePng()}>
          <ImageIcon size={16} /> {busy ? '이미지 만드는 중…' : '이미지 저장하기'}
        </button>
        <button
          type="button"
          className="btn btn-line"
          onClick={() => void shareReport(r, toast)}
        >
          <Share2 size={16} /> 결과 공유하기
        </button>
      </div>
      <div className="section-title">
        <h2>공유 이미지 미리보기</h2>
        <div className="row" style={{ gap: 6 }}>
          {(['4:5', '1:1'] as const).map((x) => (
            <button key={x} type="button" className="chip" style={{ height: 28 }} aria-pressed={ratio === x} onClick={() => setRatio(x)}>
              {x}
            </button>
          ))}
        </div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'center', overflow: 'hidden' }}>
        <ShareCard report={r} ratio={ratio} showRole={showRole} />
      </div>
      <p className="tiny">개인정보·소득은 이미지에 포함하지 않아요. 직무명 표시는 설정에서 끌 수 있어요.</p>
      <button type="button" className="btn-text" onClick={() => setHelp(true)}>
        저장이 안 되나요?
      </button>
      <Modal open={help} onClose={() => setHelp(false)} title="인쇄·저장 도움말">
        <ul className="cap" style={{ paddingLeft: 18, lineHeight: 1.8 }}>
          <li>PDF: 리포트 화면의 ‘PDF 파일 저장’을 누르면 A4 PDF가 만들어져요. 웹에서는 ‘인쇄’ → 대상 ‘PDF로 저장’도 사용할 수 있어요.</li>
          <li>아이폰 사파리: 다운로드가 막히면 공유 버튼 → ‘파일에 저장’을 이용하세요.</li>
          <li>토스 앱: 저장이 안 되면 토스 앱을 최신 버전으로 업데이트해 주세요.</li>
          <li>그래도 안 되면 결과 화면을 캡처하거나, 마이페이지에서 JSON 백업을 내보내 다른 기기에서 열어보세요.</li>
        </ul>
      </Modal>
    </Screen>
  );
}

export function ShareCard({ report: r, ratio, showRole }: { report: CareerReport; ratio: '4:5' | '1:1'; showRole: boolean }) {
  const { exposed, human } = splitTasks(r.taskAssessments);
  return (
    <div id="share-card" className={`share-card ${ratio === '4:5' ? 'r45' : 'r11'}`}>
      <div className="row between">
        <div className="row" style={{ gap: 8 }}>
          <CompassStar size={26} ring={false} />
          <div>
            <div style={{ fontWeight: 700, fontSize: 14 }}>AI직업팔자</div>
            <div style={{ fontSize: 8, letterSpacing: '0.3em', color: '#8a8a8a' }}>CAREER COMPASS</div>
          </div>
        </div>
        <span className={`badge ${r.isSample ? 'sample' : 'gray'}`}>{r.isSample ? '샘플 결과' : '내 분석 결과'}</span>
      </div>
      {showRole && <div style={{ fontSize: 13, color: '#555' }}>{r.profileSummary.role}</div>}
      <div className="row" style={{ gap: 16 }}>
        <Donut value={r.exposure.value} size={ratio === '4:5' ? 96 : 80} />
        <div>
          <div style={{ fontSize: 12, color: '#8a8a8a' }}>AI 업무 노출도</div>
          <div style={{ fontWeight: 700, fontSize: 15 }}>‘{r.archetype.title}’</div>
        </div>
      </div>
      <div style={{ fontSize: 12, lineHeight: 1.6 }}>
        {exposed[0] && (
          <div>
            <AlertTriangle size={11} style={{ display: 'inline', verticalAlign: '-1px' }} /> 변화가 빠른 업무: {exposed[0].label}
          </div>
        )}
        {human[0] && (
          <div>
            <Shield size={11} style={{ display: 'inline', verticalAlign: '-1px' }} /> 나의 강점 업무: {human[0].label}
          </div>
        )}
      </div>
      {ratio === '4:5' && (
        <div style={{ background: '#fff', borderRadius: 12, padding: '10px 12px', fontSize: 12 }}>
          <div style={{ color: '#8a8a8a', marginBottom: 4 }}>추천 방향</div>
          {r.occupationRecommendations.slice(0, 2).map((x, i) => (
            <div key={x.occupationId}>
              {i + 1}. {x.name}
            </div>
          ))}
        </div>
      )}
      <div style={{ marginTop: 'auto', fontSize: 9.5, color: '#9a9a9a' }}>
        데이터 기준 {r.dataAsOf} · {r.analysisVersion} · 직업 소멸 확률이 아닌 업무 노출도 추정입니다.
      </div>
    </div>
  );
}
