// The cuckoo clock on the wall.
export default function Clock() {
  return (
    <svg className="clock" viewBox="0 0 80 120" aria-hidden="true">
      <path d="M40 2 78 34H2z" fill="#3b2314" stroke="#c9a24b" strokeWidth="1.5" />
      <path d="M10 30q8-14 18-12M70 30q-8-14-18-12" stroke="#2f5b3a" strokeWidth="5" fill="none" strokeLinecap="round" />
      <rect x="12" y="33" width="56" height="50" fill="#6b4226" stroke="#2f1b0e" strokeWidth="2" />
      <rect x="32" y="17" width="16" height="15" rx="7" fill="#1a0f08" />
      <g className="bird">
        <circle cx="40" cy="25" r="6" fill="#e8c46a" /><path d="M45 23l8 3-8 3z" fill="#d2382c" /><circle cx="42" cy="23" r="1.2" fill="#000" />
      </g>
      <circle cx="40" cy="58" r="18" fill="#f3e9d2" stroke="#c9a24b" strokeWidth="2" />
      <path d="M40 58V46M40 58l9 5" stroke="#2f1b0e" strokeWidth="2.2" strokeLinecap="round" />
      <g className="pendulum"><path d="M40 83v22" stroke="#c9a24b" strokeWidth="2" /><circle cx="40" cy="108" r="6" fill="#c9a24b" /></g>
      <path d="M22 83v16M58 83v24" stroke="#c9a24b" strokeWidth="1" />
      <ellipse cx="22" cy="106" rx="4" ry="9" fill="#4a2e1d" /><ellipse cx="58" cy="112" rx="4" ry="8" fill="#4a2e1d" />
    </svg>
  );
}
