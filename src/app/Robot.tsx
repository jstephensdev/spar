/** The bot's picture: a cheerful robot whose eyes blink now and then (BOT-11). */
export function Robot() {
  return (
    <svg className="robot" viewBox="0 0 120 160" aria-hidden="true" focusable="false">
      <g stroke="#1a1a1a" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
        <path d="M60 26V12" fill="none" />
        <circle cx="60" cy="10" r="9" fill="#ffc93c" />
        <rect x="46" y="112" width="28" height="18" fill="#d9a86c" />
        <rect x="12" y="126" width="96" height="32" rx="16" fill="#ff9a76" />
        <rect x="8" y="26" width="104" height="92" rx="30" fill="#ffe4a8" />
        <g className="eye">
          <circle cx="38" cy="60" r="16" fill="#fff" />
          <circle cx="40" cy="62" r="9" fill="#143a5c" stroke="none" />
          <circle cx="43" cy="58" r="3.5" fill="#fff" stroke="none" />
        </g>
        <g className="eye">
          <circle cx="82" cy="60" r="16" fill="#fff" />
          <circle cx="84" cy="62" r="9" fill="#143a5c" stroke="none" />
          <circle cx="87" cy="58" r="3.5" fill="#fff" stroke="none" />
        </g>
        <path d="M38 90Q60 118 82 90Z" fill="#e8546a" />
      </g>
    </svg>
  );
}
