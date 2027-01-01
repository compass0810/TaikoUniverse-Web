// トップの飾り: 太鼓の面を惑星に見立てて、軌道を2本回す(見た目だけなので読み上げ対象外)
const RING = "M298 160A138 47 0 1 1 22 160A138 47 0 1 1 298 160Z";

export default function Orbit() {
  return (
    <svg className="orbit" viewBox="0 0 320 320" aria-hidden="true">
      <defs>
        <linearGradient id="rim" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4cc9ff" />
          <stop offset="1" stopColor="#9b5cff" />
        </linearGradient>
        <radialGradient id="face" cx="0.38" cy="0.34" r="0.75">
          <stop offset="0" stopColor="#f4f1ff" />
          <stop offset="0.6" stopColor="#c3b8ff" />
          <stop offset="1" stopColor="#7a68d8" />
        </radialGradient>
        <radialGradient id="glow">
          <stop offset="0.45" stopColor="#7c5cff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#7c5cff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="160" cy="160" r="158" fill="url(#glow)" />
      <circle cx="160" cy="160" r="86" fill="url(#rim)" />
      <circle cx="160" cy="160" r="64" fill="url(#face)" />
      {Array.from({ length: 12 }, (_, i) => (
        <circle key={i} cx="160" cy="85" r="4" fill="#f4f1ff" transform={`rotate(${i * 30} 160 160)`} />
      ))}
      <g transform="rotate(-20 160 160)">
        <path d={RING} fill="none" stroke="#8fa6ff" strokeOpacity="0.55" strokeWidth="2" />
        {/* 衛星は軌道に沿って動かす(円の形を保つ)。動きを減らす設定では止まった方を表示 */}
        <g className="moving">
          <circle r="9" fill="#4cc9ff">
            <animateMotion path={RING} dur="24s" repeatCount="indefinite" />
          </circle>
          <circle r="6" fill="#e06bff">
            <animateMotion path={RING} dur="24s" begin="-12s" repeatCount="indefinite" />
          </circle>
        </g>
        <g className="still">
          <circle cx="298" cy="160" r="9" fill="#4cc9ff" />
          <circle cx="22" cy="160" r="6" fill="#e06bff" />
        </g>
      </g>
    </svg>
  );
}
