import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Download, Printer } from 'lucide-react';
import type { CareerReport, SavedEntry } from '../domain/models';
import { GOAL_LABEL, LEVEL_LABEL } from '../domain/report';
import { splitTasks } from '../domain/scoring';
import { SCORING_CONFIG } from '../domain/scoringConfig';
import { SOURCE_MAP } from '../data/sources';
import { Bar, Gauge, Radar } from '../components/Charts';
import { CompassStar, MountainScene } from '../components/Brand';
import { Modal, Screen, TopBar, useDocumentTitle, useToast } from '../app/ui';
import { isToss } from '../services/platform';
import { exportPdf } from '../services/exporter';
import { logEvent } from '../services/platform';
import { NotFound, TYPE_LABEL, useEntry } from './Result';

const PAGES = ['표지', '커리어 명식', '현재 직무 진단', '업무별 분석', '산업·직업 전망', '미래 직업 TOP 5', '직업 궁합 비교', '생존 로드맵', '실행 체크리스트', '근거 및 한계'];

function Page({ n, r, title, sub, children }: { n: number; r: CareerReport; title: string; sub?: string; children: ReactNode }) {
  return (
    <section className="a4-page" id={`page-${n}`} aria-label={`${n}페이지 ${title}`}>
      {r.isSample && <div className="sample-band">SAMPLE</div>}
      <div className="p-head">
        <div>
          <div className="p-no">{String(n - 1).padStart(2, '0')}</div>
          <h2>{title}</h2>
          {sub && <p className="p-sub">{sub}</p>}
        </div>
        <CompassStar size={34} ring={false} />
      </div>
      <div style={{ flex: 1, minHeight: 0 }}>{children}</div>
      <Footer n={n} r={r} />
    </section>
  );
}

function Footer({ n, r }: { n: number; r: CareerReport }) {
  return (
    <div className="p-foot">
      <span>
        AI직업팔자 · 생성 {new Date(r.generatedAt).toLocaleDateString('ko-KR')} · 데이터 기준 {r.dataAsOf} · {r.analysisVersion}
        {r.isSample ? ' · 샘플(화면 예시용)' : ''}
      </span>
      <span>
        진로 참고 정보이며 채용·소득을 보장하지 않습니다 · {n} / {PAGES.length}
      </span>
    </div>
  );
}

export function ReportPages({ entry, frame }: { entry: SavedEntry; frame?: (n: number, page: ReactNode) => ReactNode }) {
  const r = entry.report;
  const p = entry.profile;
  const { exposed, human, unevaluated } = splitTasks(r.taskAssessments);
  const recs = r.occupationRecommendations;
  const pages: ReactNode[] = [
      <section className="a4-page cover" id="page-1" aria-label="표지">
        <MountainScene variant="cover" />
        {r.isSample && <div className="sample-band">SAMPLE</div>}
        <div style={{ position: 'relative', padding: '0 72px 120px', textAlign: 'center' }}>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <CompassStar size={86} tone="light" />
          </div>
          <div style={{ fontSize: 46, fontWeight: 700, marginTop: 16, letterSpacing: '-0.03em' }}>AI직업팔자</div>
          <div style={{ fontSize: 12, letterSpacing: '0.45em', opacity: 0.85 }}>CAREER COMPASS</div>
          <div style={{ fontSize: 22, marginTop: 40 }}>나의 커리어 미래 리포트</div>
          <p style={{ opacity: 0.85, fontSize: 14 }}>AI가 바꾸는 직업의 미래, 내 경력으로 미리 읽다.</p>
          <div style={{ margin: '40px auto 0', border: '1px solid rgba(255,255,255,0.55)', borderRadius: 12, padding: '16px 24px', display: 'inline-block', textAlign: 'left', fontSize: 14, lineHeight: 1.9 }}>
            <div>분석 대상 · {r.profileSummary.role}</div>
            <div>분석 일자 · {new Date(r.generatedAt).toLocaleDateString('ko-KR')}</div>
            <div>데이터 기준 · {r.dataAsOf} ({r.analysisVersion})</div>
            {r.isSample && <div>구분 · 가상 샘플 프로필(화면 예시용)</div>}
          </div>
        </div>
        <Footer n={1} r={r} />
      </section>
,
      <Page n={2} r={r} title="나의 커리어 명식" sub="당신의 커리어 성향과 경력 특징">
        <div className="grid2">
          <div className="box" style={{ display: 'flex', justifyContent: 'center' }}>
            <Radar data={r.archetype.radar} size={300} />
          </div>
          <div className="box" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', textAlign: 'center' }}>
            <div className="k">당신은</div>
            <div style={{ fontSize: 22, fontWeight: 700, margin: '10px 0' }}>‘{r.archetype.title}’</div>
            <p className="note">{r.archetype.description}</p>
          </div>
        </div>
        <div className="box">
          <table>
            <tbody>
              <tr><td className="k" style={{ width: 120 }}>현재 직무</td><td>{r.profileSummary.role}</td></tr>
              <tr><td className="k">산업 · 경력</td><td>{r.profileSummary.industry ?? '—'} · {r.profileSummary.experienceYears}년 {r.profileSummary.seniority ? `· ${r.profileSummary.seniority}` : ''}</td></tr>
              <tr><td className="k">보유 기술</td><td>{r.profileSummary.skills.map((s) => <span key={s} className="tag">{s}</span>)}</td></tr>
              <tr><td className="k">강점 역량</td><td>{r.profileSummary.strengths.map((s) => <span key={s} className="tag">{s}</span>) }{!r.profileSummary.strengths.length && '—'}</td></tr>
              <tr><td className="k">커리어 방향</td><td>{GOAL_LABEL[r.profileSummary.goal]}{r.profileSummary.targetRole ? ` · 희망: ${r.profileSummary.targetRole}` : ''}</td></tr>
              <tr><td className="k">학습 가능 시간</td><td>주 {r.profileSummary.weeklyLearningHours}시간</td></tr>
            </tbody>
          </table>
        </div>
        <div className="box">
          <div className="k" style={{ marginBottom: 6 }}>분석 요약</div>
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.75 }}>{r.narrative}</p>
          {r.aiProvider === 'remote' && <p className="note">※ 이 문장은 AI가 생성했습니다. 점수·추천에는 영향을 주지 않습니다.</p>}
        </div>
      </Page>
,
      <Page n={3} r={r} title="현재 직무 진단" sub="내 업무는 AI와 얼마나 맞닿아 있을까요?">
        <div className="grid2">
          <div className="box" style={{ textAlign: 'center' }}>
            <Gauge value={r.exposure.value} size={220} />
            <div className="v" style={{ marginTop: 6 }}>AI 업무 노출도</div>
            <div className="note">평가 커버리지 {r.exposure.coverage}% · {r.exposure.status === 'sample' ? '샘플' : '규칙 기반 추정'}</div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {[r.restructuringPressure, r.transitionReadiness, r.evidenceQuality].map((m) => (
              <div key={m.label} className="box" style={{ margin: 0 }}>
                <div className="k">{m.label}</div>
                <div className="v">
                  {m.label === '업무 재편 압력' ? LEVEL_LABEL[m.level ?? 'undetermined'] : m.value !== undefined ? `${m.value} / 100` : '판단 유보'}
                </div>
                <div className="note">{m.explanation}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="box">
          <div className="grid2">
            <div>
              <div className="k">고용 수요 전망</div>
              <div className="note">{r.employmentOutlook.explanation}</div>
            </div>
            <div>
              <div className="k">직업 소멸 확률</div>
              <div className="v" style={{ fontSize: 13 }}>{r.disappearanceProbability.explanation}</div>
            </div>
          </div>
        </div>
        <p className="note">AI 업무 노출도는 입력한 업무 중 AI가 보조·자동화하기 쉬운 업무의 가중 평균입니다. 직업이 사라질 확률이 아닙니다.</p>
      </Page>
,
      <Page n={4} r={r} title="업무별 위험 분석" sub="업무 비중, 자동화 노출도, 사람 중심 역량">
        <div className="box">
          <table>
            <thead>
              <tr><th>업무</th><th style={{ width: 60 }}>비중</th><th style={{ width: 170 }}>AI 노출도</th><th style={{ width: 170 }}>사람 중심 요소(판단/현장/대면/책임)</th></tr>
            </thead>
            <tbody>
              {[...exposed, ...unevaluated].map((t) => (
                <tr key={t.taskId}>
                  <td><b>{t.label}</b><div className="note">{t.categoryLabel ?? '미분류'}</div></td>
                  <td>{t.userTimeShare}%</td>
                  <td>{t.aiExposureScore !== undefined ? <><div style={{ marginBottom: 4 }}>{t.aiExposureScore}</div><Bar value={t.aiExposureScore} thin /></> : '미평가'}</td>
                  <td>{t.aiExposureScore !== undefined ? `${t.humanJudgmentNeed} / ${t.physicalPresenceNeed} / ${t.socialInteractionNeed} / ${t.accountabilityNeed}` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="grid2" style={{ marginTop: 14 }}>
          <div className="box">
            <div className="k">변화가 빠를 수 있는 업무</div>
            {exposed.slice(0, 3).map((t) => <div key={t.taskId} style={{ marginTop: 6, fontSize: 14 }}>· {t.label}</div>)}
          </div>
          <div className="box">
            <div className="k">사람의 판단·책임이 중요한 업무</div>
            {human.slice(0, 3).map((t) => <div key={t.taskId} style={{ marginTop: 6, fontSize: 14 }}>· {t.label}</div>)}
          </div>
        </div>
      </Page>
,
      <Page n={5} r={r} title="산업·직업 전망" sub="3·5·10년 시나리오와 전제 조건">
        <div className="box">
          <table>
            <thead><tr><th>시점</th><th>기준 시나리오</th><th>AI 도입 가속</th><th>AI 도입 지연</th></tr></thead>
            <tbody>
              {r.scenarios.map((s) => (
                <tr key={s.year}>
                  <td><b>{s.year}년</b><div className="note">{s.horizonYears}년 후 · {s.note}</div></td>
                  <td>{s.values.baseline}</td><td>{s.values.accelerated}</td><td>{s.values.delayed}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="box">
          <div className="k">입력 가정</div>
          <p className="note" style={{ margin: '6px 0 0' }}>
            값 = 현재 AI 업무 노출도 × 업무 방식 변화로 이어지는 비율(가정). 기준 {fmt(SCORING_CONFIG.scenarioAdoption.baseline)}, 가속 {fmt(SCORING_CONFIG.scenarioAdoption.accelerated)}, 지연 {fmt(SCORING_CONFIG.scenarioAdoption.delayed)}.
            기준 연도 {new Date(r.generatedAt).getFullYear()}년. 출처 기반 예측이 아니라 여러 가능성에 대비하기 위한 가정값이며, 일자리 감소율이 아닙니다.
          </p>
        </div>
        <div className="box">
          <div className="k">공식 전망 원문 확인처</div>
          {r.employmentOutlook.sourceIds.concat(['wef-2025-foj', 'oecd-2023-eo']).map((id) => (
            <div key={id} className="note" style={{ marginTop: 6 }}>· {SOURCE_MAP[id]?.publisher} — {SOURCE_MAP[id]?.title} ({SOURCE_MAP[id]?.url})</div>
          ))}
          <p className="note">이용 조건 확인 전인 자료는 수치를 수록하지 않고 링크로만 안내합니다.</p>
        </div>
      </Page>
,
      <Page n={6} r={r} title="미래 직업 TOP 5" sub="당신의 경험을 살릴 다음 목적지">
        {recs.map((x, i) => (
          <div key={x.occupationId} className="box" style={{ padding: '14px 18px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <div><b style={{ fontSize: 15 }}>{i + 1}. {x.name}</b> <span className="tag">{TYPE_LABEL[x.type]}</span></div>
              <div className="k">적합도 <b style={{ color: '#202733', fontSize: 15 }}>{x.fitScore}</b> · 난이도 {LEVEL_LABEL[x.entryDifficulty]}</div>
            </div>
            <div className="note" style={{ marginTop: 4 }}>{x.reasons[0]}</div>
            <div className="note">활용 역량: {x.transferableSkills.join(', ') || '—'} · 부족 역량: {x.missingSkills.join(', ') || '없음'}</div>
            <div className="note">준비 기간 약 {x.prepMonths.min}~{x.prepMonths.max}개월({x.prepMonths.basis}) · 직무 AI 노출도 {x.aiExposure}</div>
          </div>
        ))}
        <p className="note">적합도 = 기술 일치 40% + 업무 연관 30% + 관심·희망 15% + 목표 방향 15%. 취업 성공·연봉 상승 확률이 아닙니다.</p>
      </Page>
,
      <Page n={7} r={r} title="직업 궁합 비교" sub="유지 · 인접 전환 · 신규 진입">
        <div className="grid3">
          {r.comparison.map((c) => (
            <div key={c.key} className="box" style={{ margin: 0, background: c.recommended ? '#f4ece0' : '#fff', textAlign: 'center' }}>
              <div className="v">{c.title}</div>
              <div className="note" style={{ minHeight: 36 }}>{c.occupationName}</div>
              {[
                ['안정성', LEVEL_LABEL[c.stability]],
                ['성장 가능성', LEVEL_LABEL[c.growth]],
                ['AI 업무 노출', c.aiExposure ?? '—'],
                ['진입 난이도', LEVEL_LABEL[c.difficulty]],
                ['적합도', c.fitScore ?? '현재 직무'],
              ].map(([k, v]) => (
                <div key={k as string} style={{ marginTop: 12 }}>
                  <div className="k">{k}</div>
                  <div className="v" style={{ fontSize: 14 }}>{v}</div>
                </div>
              ))}
              {c.recommended && <div className="tag" style={{ marginTop: 14 }}>추천 경로</div>}
              <p className="note" style={{ marginTop: 10 }}>{c.summary}</p>
            </div>
          ))}
        </div>
      </Page>
,
      <Page n={8} r={r} title="나의 생존 로드맵" sub={`주 ${r.profileSummary.weeklyLearningHours}시간 학습 기준 단계별 계획`}>
        {r.roadmap.map((it) => (
          <div key={it.id} className="box" style={{ padding: '12px 18px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <b>{it.periodLabel} · {it.title}</b>
              <span className="k">약 {it.estimatedHours}시간</span>
            </div>
            <div className="note">{it.why}</div>
            <div className="note">완료 기준: {it.doneCriteria}{it.resource ? ` · 자료: ${it.resource.label}` : ''}</div>
          </div>
        ))}
      </Page>
,
      <Page n={9} r={r} title="실행 체크리스트" sub="학습 · 프로젝트 · 포트폴리오 과제">
        <div className="box">
          {r.roadmap.map((it) => (
            <div key={it.id} style={{ padding: '9px 0', borderBottom: '1px solid #f0ebe2', fontSize: 14 }}>
              <span className={`sq${entry.checks[it.id] ? ' on' : ''}`} />
              [{it.periodLabel}] {it.title}
            </div>
          ))}
        </div>
        <div className="grid2" style={{ marginTop: 14 }}>
          <div className="box">
            <div className="k">우선 보완할 역량</div>
            {(recs[0]?.missingSkills ?? []).slice(0, 5).map((s) => <div key={s} style={{ marginTop: 6 }}><span className="sq" />{s}</div>)}
            {!recs[0]?.missingSkills.length && <div className="note">부족 역량 없음</div>}
          </div>
          <div className="box">
            <div className="k">첫 번째 실행 과제</div>
            <p style={{ fontSize: 14, lineHeight: 1.7 }}>{recs[0]?.firstAction}</p>
            <div className="note">자격증은 해당 직무에서 실제 가치가 확인될 때만 준비하세요. 무료 공식 문서·실습을 먼저 권장합니다.</div>
          </div>
        </div>
        {p.automationExperience && <p className="note">자동화 경험: {p.automationExperience}</p>}
      </Page>
,
      <Page n={10} r={r} title="근거 및 한계" sub="출처 · 산정 방식 · 면책">
        <div className="box">
          <div className="k">출처 목록</div>
          {r.sourceIds.map((id) => SOURCE_MAP[id]).filter(Boolean).map((s) => (
            <div key={s.id} className="note" style={{ marginTop: 5 }}>
              · {s.publisher}, 「{s.title}」{s.publishedAt ? ` (${s.publishedAt})` : ''} — {s.referenceOnly ? '참고 링크' : '자체 데이터'} · 사용권 {s.commercialUseAllowed === true ? '허용' : s.commercialUseAllowed === false ? '제한' : '확인 중'}
            </div>
          ))}
        </div>
        <div className="box">
          <div className="k">산정 방식</div>
          <p className="note" style={{ margin: '6px 0 0' }}>
            업무 노출도 = 100 × 자동화 요인((표준화+디지털 처리)/2) × (1 − 0.6 × 사람 중심 요인). 직무 노출도 = Σ(평가된 업무 점수 × 비중) ÷ Σ(평가된 업무 비중). 미평가 업무는 0점이나 100점으로 보정하지 않고 커버리지로 표시합니다.
            가중치는 앱 내 scoring-config 한 곳에서 관리하며 ‘분석 방법’ 화면에서 모두 공개합니다.
          </p>
        </div>
        <div className="box">
          <div className="k">분석 한계</div>
          {r.limitations.map((l) => <div key={l} className="note" style={{ marginTop: 5 }}>· {l}</div>)}
        </div>
        <p className="note">
          본 리포트는 진로·고용에 관한 참고 정보이며 채용·소득·직업 안정성을 보장하지 않습니다. 데이터 기준일 {r.dataAsOf}, 분석 버전 {r.analysisVersion}.
        </p>
      </Page>
  ];
  return <>{pages.map((p, i) => <Fragment key={i}>{frame ? frame(i + 1, p) : p}</Fragment>)}</>;
}

const fmt = (o: Record<number, number>) => Object.entries(o).map(([k, v]) => `${k}년 ${Math.round(v * 100)}%`).join('/');

function ScaledPage({ children, scale }: { children: ReactNode; scale: number }) {
  return (
    <div className="a4-frame" style={{ width: 794 * scale, height: 1123 * scale }}>
      <div className="a4-scale" style={{ transform: `scale(${scale})` }}>
        {children}
      </div>
    </div>
  );
}

export function ReportScreen({ id, autoPdf }: { id: string; autoPdf?: boolean }) {
  const e = useEntry(id);
  useDocumentTitle('상세 리포트');
  const toast = useToast();
  const wrap = useRef<HTMLDivElement>(null);
  const pagesRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.45);
  const [busy, setBusy] = useState<string | null>(null);
  const [help, setHelp] = useState(false);

  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const fit = () => setScale(Math.min(1, el.clientWidth / 794));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const savePdf = async () => {
    if (!pagesRef.current) return;
    setBusy('PDF 만드는 중… 0/10');
    try {
      const msg = await exportPdf(pagesRef.current, (d, t) => setBusy(`PDF 만드는 중… ${d}/${t}`));
      toast(msg);
      if (!e?.report.isSample) void logEvent('result_kept');
    } catch (err) {
      toast(err instanceof Error ? `PDF 저장 실패: ${err.message}` : 'PDF 저장에 실패했어요.');
      setHelp(true);
    } finally {
      setBusy(null);
    }
  };

  useEffect(() => {
    if (autoPdf && e) {
      const t = setTimeout(() => void savePdf(), 400);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPdf]);

  if (!e) return <NotFound />;
  const goPage = (n: number) => document.getElementById(`frame-${n}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <Screen tab="saved" wide>
      <TopBar title="나의 미래 직업 보고서" fallback={`/r/${id}`} />
      <div className="row no-print" style={{ marginBottom: 12 }}>
        <button type="button" className="btn btn-dark" disabled={!!busy} onClick={() => void savePdf()}>
          <Download size={16} /> {busy ?? 'PDF 파일 저장'}
        </button>
        {!isToss() && (
          <button type="button" className="btn btn-line" style={{ width: 'auto', flex: 'none' }} onClick={() => window.print()} aria-label="인쇄">
            <Printer size={16} /> 인쇄
          </button>
        )}
      </div>
      <nav className="toc no-print" aria-label="목차">
        {PAGES.map((t, i) => (
          <button key={t} type="button" onClick={() => goPage(i + 1)}>
            {String(i).padStart(2, '0')} {t}
          </button>
        ))}
      </nav>
      <div ref={wrap} className="report-wrap">
        <div ref={pagesRef} className="report-pages">
          <ReportFramed entry={e} scale={scale} />
        </div>
      </div>
      <button type="button" className="btn-text no-print" onClick={() => setHelp(true)}>
        인쇄/저장 방법
      </button>
      <Modal open={help} onClose={() => setHelp(false)} title="인쇄·저장 방법">
        <ul className="cap" style={{ paddingLeft: 18, lineHeight: 1.8 }}>
          <li>‘PDF 파일 저장’은 브라우저 안에서 A4 10페이지 PDF를 만들어 저장해요(외부 전송 없음).</li>
          <li>PC 웹에서는 ‘인쇄’ → 대상 ‘PDF로 저장’ → 배경 그래픽 켜기로도 저장할 수 있어요.</li>
          <li>아이폰에서 다운로드가 막히면 공유 → ‘파일에 저장’을 이용하세요.</li>
          <li>토스 앱에서는 기기에 저장 후 PDF 뷰어로 열려요. 동작하지 않으면 토스 앱을 업데이트해주세요.</li>
        </ul>
      </Modal>
    </Screen>
  );
}

/** 각 A4 페이지를 화면 폭에 맞게 축소 표시(캡처는 원본 크기 .a4-page 기준) */
function ReportFramed({ entry, scale }: { entry: SavedEntry; scale: number }) {
  return (
    <ReportPages
      entry={entry}
      frame={(n, page) => (
        <div id={`frame-${n}`}>
          <ScaledPage scale={scale}>{page}</ScaledPage>
        </div>
      )}
    />
  );
}
