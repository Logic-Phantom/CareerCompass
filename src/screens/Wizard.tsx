import { useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import { ArrowRight, Plus, Trash2, X } from 'lucide-react';
import type { CareerGoal, CareerProfile, CareerTaskInput } from '../domain/models';
import { EXAMPLE_TASK_TAGS, TASK_CATEGORIES } from '../data/tasks';
import { classifyTask, totalShare, validateShares, withEvenShares } from '../domain/scoring';
import { goBack, navigate } from '../app/router';
import { Screen, TopBar, useDocumentTitle, useToast } from '../app/ui';
import { storage, type ProfileDraft as Draft } from '../services/storage';

export const INDUSTRIES = ['IT·소프트웨어', '금융·보험', '제조', '유통·커머스', '공공·교육', '의료·헬스케어', '미디어·콘텐츠', '건설·부동산', '서비스', '기타'];
export const EXPERIENCE = [
  { v: 0, l: '1년 미만' },
  { v: 1, l: '1~2년' },
  { v: 3, l: '3~4년' },
  { v: 5, l: '5~6년' },
  { v: 7, l: '7~9년' },
  { v: 10, l: '10~14년' },
  { v: 15, l: '15년 이상' },
];
export const SENIORITY = ['사원·주니어', '대리·선임', '과장·책임', '차장·수석', '팀장 이상', '프리랜서', '기타'];
export const EDUCATION = ['고등학교 졸업', '전문학사', '학사', '석사 이상', '기타·응답 안 함'];
export const STRENGTHS = ['분석력', '문제해결', '소통', '협업', '꼼꼼함', '기획력', '창의성', '리더십', '실행력', '학습력', '설득', '기술 이해'];
export const SKILL_SUGGEST = ['JavaScript', 'TypeScript', 'React', 'Java', 'Python', 'SQL', 'Linux', 'Tomcat', 'Docker', 'AWS', 'Git', '엑셀', 'Figma', 'ChatGPT', '문서작성', '데이터분석'];
export const GOALS: { v: CareerGoal; l: string; d: string }[] = [
  { v: 'stay', l: '현재 직무 유지', d: '지금 일을 AI와 함께 더 잘하고 싶어요' },
  { v: 'adjacent', l: '인접 직무 전환', d: '경력을 살려 가까운 직무로 옮기고 싶어요' },
  { v: 'switch', l: '완전 전환', d: '새로운 분야로 도전하고 싶어요' },
  { v: 'explore', l: '아직 모름', d: '선택지를 넓게 보고 싶어요' },
];
export const INTERESTS = ['AI', '클라우드', '인프라', '데이터', '보안', '기획', '디자인', '마케팅', '교육', '금융', '콘텐츠', '자동화'];
export const PRIORITIES = ['안정성', '연봉', '성장', '워라밸', '자율성', '의미·보람'];
export const WORKSTYLES = ['정규직', '프리랜서', '원격 근무', '창업', '상관없음'];
export const INCOME = ['응답 안 함', '3천만 원 미만', '3~5천만 원', '5~7천만 원', '7천만 원~1억 원', '1억 원 이상'];

const newTask = (title = '', categoryId?: string): CareerTaskInput => ({
  id: `t_${Math.random().toString(36).slice(2, 9)}`,
  title,
  timeShare: 0,
  categoryId,
});

const initialDraft = (): Draft =>
  storage.getDraft() ?? {
    currentRole: '',
    industry: '',
    experienceYears: 3,
    region: '대한민국',
    tasks: withEvenShares([newTask()]),
    manualShares: false,
    skills: [],
    strengths: [],
    careerGoal: 'explore',
    targetIndustries: [],
    weeklyLearningHours: 5,
    priorities: [],
    preferredIncomeBand: '응답 안 함',
  };

function TagInput({ values, onChange, placeholder, suggestions }: { values: string[]; onChange: (v: string[]) => void; placeholder: string; suggestions?: string[] }) {
  const [text, setText] = useState('');
  const add = (v: string) => {
    const t = v.trim().slice(0, 30);
    if (t && !values.includes(t) && values.length < 30) onChange([...values, t]);
    setText('');
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if ((e.key === 'Enter' || e.key === ',') && !e.nativeEvent.isComposing) {
      e.preventDefault();
      add(text);
    }
  };
  return (
    <>
      <div className="row">
        <input className="input" value={text} placeholder={placeholder} onChange={(e) => setText(e.target.value)} onKeyDown={onKey} aria-label={placeholder} />
        <button type="button" className="btn btn-line btn-sm" style={{ height: 48, width: 'auto', flexShrink: 0, whiteSpace: 'nowrap' }} onClick={() => add(text)}>
          추가
        </button>
      </div>
      {values.length > 0 && (
        <div className="chips">
          {values.map((v) => (
            <span key={v} className="chip" aria-pressed="true">
              {v}
              <button type="button" className="x" aria-label={`${v} 삭제`} onClick={() => onChange(values.filter((x) => x !== v))}>
                <X size={14} />
              </button>
            </span>
          ))}
        </div>
      )}
      {suggestions && (
        <div className="chips">
          {suggestions
            .filter((s) => !values.includes(s))
            .slice(0, 10)
            .map((s) => (
              <button key={s} type="button" className="chip" onClick={() => add(s)}>
                <Plus size={12} /> {s}
              </button>
            ))}
        </div>
      )}
    </>
  );
}

function MultiChips({ options, values, onChange, max }: { options: string[]; values: string[]; onChange: (v: string[]) => void; max?: number }) {
  return (
    <div className="chips" role="group">
      {options.map((o) => {
        const on = values.includes(o);
        return (
          <button
            key={o}
            type="button"
            className="chip"
            aria-pressed={on}
            onClick={() => (on ? onChange(values.filter((x) => x !== o)) : (!max || values.length < max) && onChange([...values, o]))}
          >
            {o}
          </button>
        );
      })}
    </div>
  );
}

const TITLES = ['기본 정보를 입력해주세요', '실제 수행 업무를 알려주세요', '보유 역량을 알려주세요', '원하는 미래를 알려주세요'];
const LEADS = [
  '정확한 분석을 위해 현재 커리어를 알려주세요.',
  '자주 하는 일을 눌러 고르세요. 목록에 없으면 직접 적을 수 있어요.',
  '모두 선택이에요. 적을수록 추천 직업과 준비도가 자세해져요.',
  '모두 선택이에요. 목표에 맞춰 추천 방향과 로드맵을 조정해요.',
];

export function Wizard({ step }: { step: number }) {
  useDocumentTitle('정보 입력');
  const toast = useToast();
  const [d, setD] = useState<Draft>(initialDraft);
  const [touched, setTouched] = useState(false);
  const set = (p: Draft) => setD((cur) => ({ ...cur, ...p }));

  // 입력 도중 자동 임시 저장
  useEffect(() => {
    storage.saveDraft({ ...d, step });
  }, [d, step]);

  useEffect(() => setTouched(false), [step]);

  const tasks = useMemo(() => d.tasks ?? [], [d.tasks]);
  const shareCheck = validateShares(tasks);
  const errors = useMemo(() => {
    const e: string[] = [];
    if (step === 1 && !d.currentRole?.trim()) e.push('현재 직업/직무명을 입력해주세요.');
    if (step === 2) {
      if (tasks.some((t) => !t.title.trim())) e.push('업무명이 비어 있는 항목이 있어요.');
      if (!shareCheck.ok && shareCheck.message) e.push(shareCheck.message);
    }
    return e;
  }, [step, d.currentRole, tasks, shareCheck]);

  // 비중을 직접 고치기 전까지는 업무를 더하거나 뺄 때마다 자동으로 똑같이 나눈다.
  // manualShares가 없는 예전 임시 저장본은 적어 둔 비중이 있으면 그대로 둔다.
  const manual = d.manualShares ?? tasks.some((t) => t.timeShare > 0);
  const setTasks = (list: CareerTaskInput[]) => {
    const next = list.length ? list : [newTask()];
    set({ tasks: manual ? next : withEvenShares(next), manualShares: manual });
  };
  const toggleTag = (tag: (typeof EXAMPLE_TASK_TAGS)[number]) => {
    if (tasks.some((t) => t.title.trim() === tag.title)) return setTasks(tasks.filter((t) => t.title.trim() !== tag.title));
    const empty = tasks.find((t) => !t.title.trim());
    if (empty) return setTasks(tasks.map((t) => (t.id === empty.id ? { ...t, title: tag.title, categoryId: tag.categoryId } : t)));
    if (tasks.length >= 10) return toast('업무는 10개까지 넣을 수 있어요.');
    setTasks([...tasks, newTask(tag.title, tag.categoryId)]);
  };

  const updateTask = (id: string, p: Partial<CareerTaskInput>) => set({ tasks: tasks.map((t) => (t.id === id ? { ...t, ...p } : t)) });

  const next = () => {
    setTouched(true);
    if (errors.length) {
      toast(errors[0]);
      return;
    }
    if (step < 4) navigate(`/input/${step + 1}`);
    else submit();
  };

  /** 결과로 간다. 3·4단계는 선택이라 건너뛰어도 되지만, 1·2단계 필수값이 없으면 그 단계로 돌려보낸다. */
  const submit = () => {
    if (!d.currentRole?.trim()) {
      toast('현재 직업/직무명을 입력해주세요.');
      return navigate('/input/1');
    }
    if (tasks.some((t) => !t.title.trim()) || !shareCheck.ok) {
      toast(shareCheck.message ?? '업무명이 비어 있는 항목이 있어요.');
      return navigate('/input/2');
    }
    const profile: CareerProfile = {
      id: `p_${Date.now().toString(36)}`,
      createdAt: new Date().toISOString(),
      currentRole: d.currentRole.trim(),
      industry: d.industry || undefined,
      experienceYears: d.experienceYears ?? 0,
      seniority: d.seniority || undefined,
      region: d.region || '대한민국',
      tasks: tasks.map((t) => ({ ...t, title: t.title.trim(), description: t.description?.trim() || undefined })),
      skills: d.skills ?? [],
      certificates: d.certificates ?? [],
      education: d.education || undefined,
      strengths: d.strengths ?? [],
      automationExperience: d.automationExperience || undefined,
      careerGoal: d.careerGoal ?? 'explore',
      targetRole: d.targetRole?.trim() || undefined,
      targetIndustries: d.targetIndustries ?? [],
      workStyle: d.workStyle || undefined,
      weeklyLearningHours: d.weeklyLearningHours ?? 0,
      priorities: d.priorities ?? [],
      preferredIncomeBand: d.preferredIncomeBand,
    };
    sessionStorage.setItem('ajp.pendingProfile', JSON.stringify(profile));
    navigate('/analyzing');
  };

  return (
    <Screen noNav>
      <TopBar title={TITLES[step - 1]} fallback={step > 1 ? `/input/${step - 1}` : '/home'} />
      <p className="lead">{LEADS[step - 1]}</p>
      <div className="progress" aria-label={`${step}/4 단계`}>
        <div className="track">
          <div className="fill" style={{ width: `${(step / 4) * 100}%` }} />
        </div>
        <span className="count num">{step} / 4</span>
      </div>

      {step === 1 && (
        <>
          <div className="field">
            <label htmlFor="role">
              현재 직업/직무<span className="req">*</span>
            </label>
            <input id="role" className="input" maxLength={60} value={d.currentRole ?? ''} placeholder="예) 백엔드 개발자, 마케팅 기획" onChange={(e) => set({ currentRole: e.target.value })} />
            {touched && !d.currentRole?.trim() && <span className="err">현재 직업/직무명을 입력해주세요.</span>}
          </div>
          <div className="field">
            <label htmlFor="ind">산업군</label>
            <select id="ind" className="select" value={INDUSTRIES.includes(d.industry ?? '') || !d.industry ? d.industry ?? '' : '기타'} onChange={(e) => set({ industry: e.target.value })}>
              <option value="">선택해주세요</option>
              {INDUSTRIES.map((i) => (
                <option key={i}>{i}</option>
              ))}
            </select>
            {(d.industry === '기타' || (d.industry && !INDUSTRIES.includes(d.industry))) && (
              <input className="input" placeholder="산업군 직접 입력" maxLength={30} value={d.industry === '기타' ? '' : d.industry} onChange={(e) => set({ industry: e.target.value || '기타' })} />
            )}
          </div>
          <div className="field">
            <label htmlFor="exp">경력</label>
            <select id="exp" className="select" value={d.experienceYears ?? 0} onChange={(e) => set({ experienceYears: Number(e.target.value) })}>
              {EXPERIENCE.map((x) => (
                <option key={x.v} value={x.v}>
                  {x.l}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="sen">직급/역할</label>
            <select id="sen" className="select" value={d.seniority ?? ''} onChange={(e) => set({ seniority: e.target.value })}>
              <option value="">선택 안 함</option>
              {SENIORITY.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="region">근무 지역</label>
            <input id="region" className="input" maxLength={20} value={d.region ?? ''} placeholder="대한민국" onChange={(e) => set({ region: e.target.value })} />
            <span className="hint">시·도 수준까지만 입력해주세요. 정확한 주소는 받지 않아요.</span>
          </div>
        </>
      )}

      {step === 2 && (
        <>
          <div className="field">
            <span className="label">자주 하는 업무 고르기</span>
            <div className="chips" role="group" aria-label="예시 업무">
              {EXAMPLE_TASK_TAGS.map((tag) => {
                const on = tasks.some((t) => t.title.trim() === tag.title);
                return (
                  <button key={tag.title} type="button" className="chip" aria-pressed={on} onClick={() => toggleTag(tag)}>
                    {!on && <Plus size={12} />} {tag.title}
                  </button>
                );
              })}
            </div>
            <span className="hint">비중은 자동으로 똑같이 나눠요. 실제와 다르면 아래에서 고쳐주세요.</span>
          </div>
          <div className="sample-note" style={{ color: 'var(--ink-2)' }}>
            고객사명·프로젝트명·내부 정보는 입력하지 마세요. 업무 내용은 이 기기에만 저장돼요.
          </div>
          {tasks.map((t, i) => {
            const auto = !t.categoryId ? classifyTask(t) : undefined;
            return (
              <div key={t.id} className="task-item">
                <div className="row between" style={{ marginBottom: 10 }}>
                  <span className="h-sm">업무 {i + 1}</span>
                  {tasks.length > 1 && (
                    <button type="button" className="btn-text" aria-label={`업무 ${i + 1} 삭제`} onClick={() => setTasks(tasks.filter((x) => x.id !== t.id))}>
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
                <input className="input" placeholder="업무명 (예: 장애 원인 파악)" maxLength={40} value={t.title} onChange={(e) => updateTask(t.id, { title: e.target.value })} aria-label={`업무 ${i + 1} 이름`} />
                {touched && !t.title.trim() && <span className="err">업무명을 입력해주세요.</span>}
                <textarea className="textarea" style={{ marginTop: 8, minHeight: 64 }} maxLength={200} placeholder="업무 설명 (선택)" value={t.description ?? ''} onChange={(e) => updateTask(t.id, { description: e.target.value })} aria-label={`업무 ${i + 1} 설명`} />
                <div className="row" style={{ marginTop: 8 }}>
                  <select className="select" value={t.categoryId ?? ''} onChange={(e) => updateTask(t.id, { categoryId: e.target.value || undefined })} aria-label={`업무 ${i + 1} 유형`}>
                    <option value="">업무 유형 자동 분류</option>
                    {TASK_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.group} · {c.label}
                      </option>
                    ))}
                  </select>
                  <input
                    className="input share-input num"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={100}
                    value={Number.isFinite(t.timeShare) ? t.timeShare : ''}
                    onChange={(e) => {
                      const timeShare = e.target.value === '' ? 0 : Math.max(0, Math.min(100, Math.round(Number(e.target.value))));
                      set({ tasks: tasks.map((x) => (x.id === t.id ? { ...x, timeShare } : x)), manualShares: true });
                    }}
                    aria-label={`업무 ${i + 1} 비중(%)`}
                  />
                  <span className="cap">%</span>
                </div>
                {!t.categoryId && t.title.trim() && (
                  <p className="hint" style={{ margin: '6px 0 0' }}>
                    {auto?.category ? `자동 분류: ${auto.category.label}` : '자동 분류 불가 — 유형을 고르지 않으면 ‘미평가’로 남아요.'}
                  </p>
                )}
              </div>
            );
          })}
          <div className={`sumbar ${shareCheck.ok ? 'ok' : touched ? 'bad' : ''}`}>
            <span>
              업무 비중 합계 <b className="num">{totalShare(tasks)}%</b> / 100%
            </span>
            <button
              type="button"
              className="btn btn-line btn-sm"
              onClick={() => {
                set({ tasks: withEvenShares(tasks), manualShares: false });
                toast('균등하게 나눴어요. 실제 비중에 맞게 조정해주세요.');
              }}
            >
              균등 분배
            </button>
          </div>
          <button type="button" className="btn btn-line" onClick={() => setTasks([...tasks, newTask()])} disabled={tasks.length >= 10}>
            <Plus size={16} /> 업무 추가
          </button>
        </>
      )}

      {step === 3 && (
        <>
          <div className="field">
            <span className="label">보유 기술·도구</span>
            <TagInput values={d.skills ?? []} onChange={(v) => set({ skills: v })} placeholder="기술을 입력하고 추가" suggestions={SKILL_SUGGEST} />
          </div>
          <div className="field">
            <span className="label">자격증 (선택)</span>
            <TagInput values={d.certificates ?? []} onChange={(v) => set({ certificates: v })} placeholder="예) 정보처리기사" />
          </div>
          <div className="field">
            <label htmlFor="edu">학력/전공 (선택)</label>
            <select id="edu" className="select" value={d.education ?? ''} onChange={(e) => set({ education: e.target.value })}>
              <option value="">선택 안 함</option>
              {EDUCATION.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <span className="label">강점 역량 (최대 5개)</span>
            <MultiChips options={STRENGTHS} values={d.strengths ?? []} onChange={(v) => set({ strengths: v })} max={5} />
          </div>
          <div className="field">
            <label htmlFor="auto">자동화·AI 도구 사용 경험 (선택)</label>
            <input id="auto" className="input" maxLength={80} value={d.automationExperience ?? ''} placeholder="예) 엑셀 매크로, ChatGPT로 문서 초안 작성" onChange={(e) => set({ automationExperience: e.target.value })} />
          </div>
        </>
      )}

      {step === 4 && (
        <>
          <div className="field">
            <span className="label">커리어 방향</span>
            <div className="stack" style={{ gap: 8 }}>
              {GOALS.map((g) => (
                <button
                  key={g.v}
                  type="button"
                  className="task-item"
                  aria-pressed={d.careerGoal === g.v}
                  onClick={() => set({ careerGoal: g.v })}
                  style={{ textAlign: 'left', margin: 0, borderColor: d.careerGoal === g.v ? 'var(--ink)' : undefined, background: d.careerGoal === g.v ? 'var(--point-tint)' : undefined }}
                >
                  <div className="h-sm">{g.l}</div>
                  <div className="cap">{g.d}</div>
                </button>
              ))}
            </div>
          </div>
          <div className="field">
            <label htmlFor="target">희망 직무 (선택)</label>
            <input id="target" className="input" maxLength={40} value={d.targetRole ?? ''} placeholder="예) 클라우드 엔지니어, 데이터 분석가" onChange={(e) => set({ targetRole: e.target.value })} />
          </div>
          <div className="field">
            <span className="label">관심 분야</span>
            <MultiChips options={INTERESTS} values={d.targetIndustries ?? []} onChange={(v) => set({ targetIndustries: v })} />
          </div>
          <div className="field">
            <label htmlFor="hours">
              주당 학습 가능 시간 <b className="num">{d.weeklyLearningHours ?? 0}시간</b>
            </label>
            <input id="hours" className="range" type="range" min={0} max={20} step={1} value={d.weeklyLearningHours ?? 0} onChange={(e) => set({ weeklyLearningHours: Number(e.target.value) })} />
          </div>
          <div className="field">
            <span className="label">가장 중요한 목표 (최대 3개)</span>
            <MultiChips options={PRIORITIES} values={d.priorities ?? []} onChange={(v) => set({ priorities: v })} max={3} />
          </div>
          <div className="field">
            <label htmlFor="ws">희망 근무 형태 (선택)</label>
            <select id="ws" className="select" value={d.workStyle ?? ''} onChange={(e) => set({ workStyle: e.target.value })}>
              <option value="">선택 안 함</option>
              {WORKSTYLES.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="inc">희망 소득 구간 (선택)</label>
            <select id="inc" className="select" value={d.preferredIncomeBand ?? '응답 안 함'} onChange={(e) => set({ preferredIncomeBand: e.target.value })}>
              {INCOME.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <span className="hint">소득 정보는 결과서·공유 이미지에 표시하지 않아요.</span>
          </div>
        </>
      )}

      {step === 3 && (
        <button type="button" className="btn-text skip-link" onClick={submit}>
          3·4단계 건너뛰고 결과 보기
        </button>
      )}
      <div className="sticky-cta">
        {step > 1 && (
          <button type="button" className="btn btn-line" onClick={() => goBack(`/input/${step - 1}`)}>
            이전
          </button>
        )}
        <button type="button" className="btn btn-dark" onClick={next}>
          {step < 4 ? '다음' : '결과 보기'} <ArrowRight size={16} />
        </button>
      </div>
    </Screen>
  );
}
