import { useEffect, useRef, useState } from 'react';
import { Check, Loader2, RotateCcw } from 'lucide-react';
import type { CareerProfile, CareerReport } from '../domain/models';
import { assessTasks, computeExposure } from '../domain/scoring';
import { recommend } from '../domain/matching';
import { buildReport } from '../domain/report';
import { navigate } from '../app/router';
import { Screen, TopBar, useDocumentTitle } from '../app/ui';
import { storage } from '../services/storage';
import { enhanceNarrative } from '../services/ai';
import { logEvent } from '../services/platform';
import { SAMPLE_PROFILE } from '../data/sample';
import { CompassStar } from '../components/Brand';

const STEPS = [
  '입력한 업무를 직무 태그로 분류',
  '업무별 AI 노출도 계산',
  '산업·직업 전망 데이터 매칭',
  '개인 역량과 전환 직무 적합도 계산',
  '개인별 로드맵 구성',
  '리포트 생성',
];

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function Analyzing() {
  useDocumentTitle('분석 중');
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const ran = useRef(false);

  const run = async () => {
    setError(null);
    setStep(0);
    try {
      const raw = sessionStorage.getItem('ajp.pendingProfile');
      if (!raw) throw new Error('분석할 입력 정보가 없어요. 정보 입력부터 다시 진행해주세요.');
      const profile = JSON.parse(raw) as CareerProfile;
      // 각 단계는 실제 계산 함수 실행 후 다음 단계로 넘어간다
      const assessments = assessTasks(profile.tasks);
      setStep(1);
      await wait(350);
      computeExposure(assessments);
      setStep(2);
      await wait(350);
      recommend(profile, assessments);
      setStep(3);
      await wait(350);
      setStep(4);
      await wait(300);
      let report: CareerReport = buildReport(profile);
      setStep(5);
      const s = storage.getSettings();
      const ai = await enhanceNarrative(report, { enabled: s.aiEnhance, consent: s.aiConsent });
      if (ai.narrative) report = { ...report, narrative: ai.narrative, aiProvider: 'remote' };
      if (ai.fallbackReason) setNote(ai.fallbackReason);
      await wait(300);
      if (!storage.saveEntry({ report, profile, checks: {} })) throw new Error('기기 저장 공간이 부족해 결과를 저장하지 못했어요.');
      void logEvent('analysis_completed');
      storage.clearDraft();
      sessionStorage.removeItem('ajp.pendingProfile');
      setStep(6);
      await wait(250);
      navigate(`/r/${report.id}`, { replace: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : '알 수 없는 오류가 발생했어요.');
    }
  };

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    void run();
  }, []);

  return (
    <Screen noNav>
      <TopBar title="분석 중" back={false} />
      <div style={{ textAlign: 'center', marginTop: 24 }}>
        <div className={error ? '' : 'spin'} style={{ display: 'inline-block', animationDuration: '6s' }}>
          <CompassStar size={84} tone="gold" />
        </div>
        <h2 className="h-lg" style={{ marginTop: 18 }}>
          {error ? '분석을 완료하지 못했어요' : '당신의 커리어 방향을 읽는 중이에요'}
        </h2>
        <p className="cap">API 없이 규칙 기반 분석 엔진으로 계산합니다.</p>
      </div>
      <ol className="steps">
        {STEPS.map((s, i) => (
          <li key={s} className={i < step ? 'done' : i === step && !error ? 'active' : ''}>
            <span className="dot">{i < step ? <Check size={13} /> : i === step && !error ? <Loader2 size={13} className="spin" /> : i + 1}</span>
            {s}
          </li>
        ))}
      </ol>
      {note && <p className="hint">{note}</p>}
      {error && (
        <div className="card tint">
          <p style={{ margin: '0 0 12px', fontSize: 14 }}>{error}</p>
          <div className="row">
            <button type="button" className="btn btn-dark" onClick={() => void run()}>
              <RotateCcw size={16} /> 다시 시도
            </button>
            <button type="button" className="btn btn-line" onClick={() => navigate('/input/1', { replace: true })}>
              입력 수정
            </button>
          </div>
        </div>
      )}
    </Screen>
  );
}

/** 샘플 결과 — 가상 프로필로 같은 엔진을 돌리고 샘플 플래그를 붙인다 */
export const SAMPLE_REPORT_ID = 'sample-report';
export function loadSample(): string {
  const existing = storage.getEntry(SAMPLE_REPORT_ID);
  if (!existing) {
    const report = buildReport(SAMPLE_PROFILE, { id: SAMPLE_REPORT_ID, isSample: true, now: new Date() });
    storage.saveEntry({ report, profile: SAMPLE_PROFILE, checks: {} });
  }
  return SAMPLE_REPORT_ID;
}

export function SampleLoader() {
  useEffect(() => {
    navigate(`/r/${loadSample()}`, { replace: true });
  }, []);
  return null;
}
