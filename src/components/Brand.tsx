/** 브랜드 그래픽 — 8방위 나침반 별(로고), 산 풍경 일러스트. 모두 SVG(외부 이미지 없음). */

type Tone = 'ink' | 'gold' | 'light';

function starPaths(cx: number, cy: number, long: number, short: number, base: number) {
  const parts: { d: string; side: 0 | 1; major: boolean }[] = [];
  for (let i = 0; i < 8; i++) {
    const major = i % 2 === 0;
    const a = (i * Math.PI) / 4;
    const L = major ? long : short;
    const tip = [cx + L * Math.sin(a), cy - L * Math.cos(a)];
    const left = [cx + base * Math.sin(a - Math.PI / 4), cy - base * Math.cos(a - Math.PI / 4)];
    const right = [cx + base * Math.sin(a + Math.PI / 4), cy - base * Math.cos(a + Math.PI / 4)];
    const f = (p: number[]) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`;
    parts.push({ d: `M${cx} ${cy}L${f(tip)}L${f(left)}Z`, side: 0, major });
    parts.push({ d: `M${cx} ${cy}L${f(tip)}L${f(right)}Z`, side: 1, major });
  }
  return parts;
}

const PALETTE: Record<Tone, { a: string; b: string; ring: string; minorA: string; minorB: string }> = {
  ink: { a: '#1b1b1b', b: '#6b665e', ring: '#1b1b1b', minorA: '#b8925c', minorB: '#e3cfa9' },
  gold: { a: '#b8925c', b: '#f0dcb4', ring: '#d4b384', minorA: '#8f6f43', minorB: '#d4b384' },
  light: { a: '#ffffff', b: '#cfc6b8', ring: '#ffffff', minorA: '#d4b384', minorB: '#f0e2c8' },
};

export function CompassStar({ size = 48, tone = 'ink', ring = true }: { size?: number; tone?: Tone; ring?: boolean }) {
  const p = PALETTE[tone];
  const parts = starPaths(50, 50, 46, 24, 7);
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      {ring && <circle cx="50" cy="50" r="27" fill="none" stroke={p.ring} strokeWidth="1.4" opacity="0.7" />}
      {parts
        .filter((x) => !x.major)
        .map((x, i) => (
          <path key={`m${i}`} d={x.d} fill={x.side ? p.minorB : p.minorA} />
        ))}
      {parts
        .filter((x) => x.major)
        .map((x, i) => (
          <path key={`M${i}`} d={x.d} fill={x.side ? p.b : p.a} />
        ))}
      <circle cx="50" cy="50" r="2.6" fill={p.minorB} />
    </svg>
  );
}

export function Wordmark({ light = false, size = 'md' }: { light?: boolean; size?: 'md' | 'lg' }) {
  return (
    <div style={{ textAlign: 'center', color: light ? '#fff' : 'var(--ink)' }}>
      <div className="brand-name" style={size === 'md' ? { fontSize: 22, margin: '10px 0 2px' } : undefined}>
        AI직업팔자
      </div>
      <div className="brand-en">CAREER COMPASS</div>
    </div>
  );
}

/** 산 능선 일러스트 — 스플래시/표지용. 사진 대신 단순한 2D 레이어. */
export function MountainScene({ variant = 'dusk' }: { variant?: 'dusk' | 'cover' }) {
  const sky = variant === 'dusk' ? ['#5b4a38', '#a58663', '#d9c09a'] : ['#3f372e', '#7b6650', '#b59a76'];
  return (
    <svg className="scene" viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id={`sky-${variant}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={sky[0]} />
          <stop offset="0.45" stopColor={sky[1]} />
          <stop offset="0.7" stopColor={sky[2]} />
        </linearGradient>
        <linearGradient id={`fade-${variant}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.55" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.55" />
        </linearGradient>
      </defs>
      <rect width="400" height="800" fill={`url(#sky-${variant})`} />
      <circle cx="292" cy="372" r="34" fill="#f3dfb8" opacity="0.55" />
      <path d="M0 470 L60 420 L110 452 L170 392 L232 446 L290 400 L350 440 L400 412 V800 H0Z" fill="#8c7458" opacity="0.55" />
      <path d="M0 520 L48 486 L96 506 L150 460 L212 512 L262 476 L330 520 L400 488 V800 H0Z" fill="#6c5843" opacity="0.75" />
      <path d="M0 586 L70 540 L130 566 L196 528 L258 574 L320 546 L400 580 V800 H0Z" fill="#4c3e30" />
      <path d="M0 650 L90 612 L160 636 L240 604 L310 640 L400 618 V800 H0Z" fill="#33291f" />
      {Array.from({ length: 16 }).map((_, i) => {
        const x = 8 + i * 25 + (i % 3) * 4;
        const h = 26 + ((i * 37) % 22);
        const y = 668 + ((i * 13) % 18);
        return <path key={i} d={`M${x} ${y} l9 -${h} l9 ${h}Z`} fill="#241c15" />;
      })}
      <rect width="400" height="800" fill={`url(#fade-${variant})`} />
    </svg>
  );
}
