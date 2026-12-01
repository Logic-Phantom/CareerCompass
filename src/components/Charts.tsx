import { Cloud, CloudRain, CloudSun, HelpCircle, Sun } from 'lucide-react';
import type { Level3 } from '../domain/models';

const polar = (cx: number, cy: number, r: number, deg: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
};
const arc = (cx: number, cy: number, r: number, start: number, end: number) => {
  const [x1, y1] = polar(cx, cy, r, start);
  const [x2, y2] = polar(cx, cy, r, end);
  const large = end - start > 180 ? 1 : 0;
  return `M${x1} ${y1} A${r} ${r} 0 ${large} 1 ${x2} ${y2}`;
};

/** 열린 원형 게이지(시안 05) — 금색: 값, 먹색: 나머지 */
export function Gauge({ value, size = 168, label, sub }: { value?: number; size?: number; label?: string; sub?: string }) {
  const v = value ?? 0;
  const start = -140;
  const end = 140;
  const mid = start + ((end - start) * v) / 100;
  return (
    <div style={{ position: 'relative', width: size, height: size, margin: '0 auto' }}>
      <svg width={size} height={size} viewBox="0 0 120 120" role="img" aria-label={`${label ?? '점수'} ${value ?? '미평가'}`}>
        <path d={arc(60, 60, 50, start, end)} stroke="#ece8e1" strokeWidth="7" fill="none" strokeLinecap="round" />
        {value !== undefined && v > 0 && <path d={arc(60, 60, 50, start, Math.max(start + 1, mid))} stroke="#d4b384" strokeWidth="7" fill="none" strokeLinecap="round" />}
        {value !== undefined && v < 100 && <path d={arc(60, 60, 50, Math.min(mid + 6, end), end)} stroke="#1b1b1b" strokeWidth="7" fill="none" strokeLinecap="round" opacity={0.9} />}
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <div className="num" style={{ fontSize: size * 0.24, fontWeight: 700, lineHeight: 1 }}>
          {value ?? '—'}
        </div>
        <div className="tiny" style={{ marginTop: 4 }}>{value !== undefined ? '/100' : '미평가'}</div>
        {sub && <div className="tiny" style={{ marginTop: 2 }}>{sub}</div>}
      </div>
    </div>
  );
}

/** 도넛(시안 07) */
export function Donut({ value, size = 92, stroke = 9 }: { value?: number; size?: number; stroke?: number }) {
  const r = 50 - stroke / 2 - 2;
  const c = 2 * Math.PI * r;
  const v = value ?? 0;
  return (
    <div style={{ position: 'relative', width: size, height: size, flex: 'none' }}>
      <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={`${value ?? '미평가'}%`}>
        <circle cx="50" cy="50" r={r} fill="none" stroke="#ece8e1" strokeWidth={stroke} />
        <circle cx="50" cy="50" r={r} fill="none" stroke="#d4b384" strokeWidth={stroke} strokeDasharray={`${(c * v) / 100} ${c}`} transform="rotate(-90 50 50)" strokeLinecap="round" />
        <circle cx="50" cy="50" r={r - stroke - 3} fill="none" stroke="#1b1b1b" strokeWidth="1" opacity="0.08" />
      </svg>
      <div className="num" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: size * 0.2 }}>
        {value !== undefined ? `${value}%` : '—'}
      </div>
    </div>
  );
}

export function Bar({ value, dark, thin }: { value?: number; dark?: boolean; thin?: boolean }) {
  return (
    <div className={`bar${dark ? ' dark' : ''}${thin ? ' thin' : ''}`} role="presentation">
      <i style={{ width: `${Math.max(0, Math.min(100, value ?? 0))}%` }} />
    </div>
  );
}

/** 5축 레이더(사용자 응답 기반) */
export function Radar({ data, size = 220 }: { data: { label: string; value: number }[]; size?: number }) {
  const n = data.length;
  const cx = 110;
  const cy = 108;
  const R = 72;
  const pt = (i: number, r: number) => polar(cx, cy, r, (360 / n) * i);
  const ring = (k: number) => data.map((_, i) => pt(i, (R * k) / 4).join(',')).join(' ');
  const poly = data.map((d, i) => pt(i, (R * d.value) / 100).join(',')).join(' ');
  return (
    <svg width={size} height={size} viewBox="0 0 220 220" role="img" aria-label="역량 레이더">
      {[1, 2, 3, 4].map((k) => (
        <polygon key={k} points={ring(k)} fill="none" stroke="#e5dfd4" strokeWidth="1" />
      ))}
      {data.map((_, i) => {
        const [x, y] = pt(i, R);
        return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="#e5dfd4" />;
      })}
      <polygon points={poly} fill="rgba(212,179,132,0.28)" stroke="#b8925c" strokeWidth="1.5" />
      {data.map((d, i) => {
        const [x, y] = pt(i, R + 20);
        return (
          <text key={d.label} x={x} y={y} textAnchor="middle" dominantBaseline="middle" fontSize="10.5" fill="#3a3a3a" fontWeight={600}>
            {d.label}
            <tspan x={x} dy="12" fontSize="9" fill="#b8925c">({d.value})</tspan>
          </text>
        );
      })}
    </svg>
  );
}

export const WEATHER: Record<Level3 | 'undetermined', { label: string; desc: string; Icon: typeof Sun }> = {
  low: { label: '맑음', desc: '업무 변화 압력이 낮은 편이에요', Icon: Sun },
  medium: { label: '구름 조금', desc: '일부 업무부터 변화가 시작될 수 있어요', Icon: CloudSun },
  high: { label: '흐림', desc: '업무 방식 변화에 대비가 필요해요', Icon: Cloud },
  undetermined: { label: '관측 중', desc: '평가된 업무가 부족해 판단을 유보했어요', Icon: HelpCircle },
};
export const RainIcon = CloudRain;

export function WeatherIcon({ level, size = 44 }: { level: Level3 | 'undetermined'; size?: number }) {
  const { Icon } = WEATHER[level];
  return <Icon size={size} strokeWidth={1.3} color={level === 'low' ? '#d4b384' : '#8a8378'} aria-hidden="true" />;
}
