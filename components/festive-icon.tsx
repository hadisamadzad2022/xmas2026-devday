type Glyph = "bauble" | "coin" | "crown" | "lights" | "star" | "tinsel";

export function FestiveIcon({ glyph, color }: { glyph: Glyph; color?: string }) {
  return (
    <svg className="festive-icon" viewBox="0 0 40 40" width="1em" height="1em" aria-hidden="true" focusable="false">
      {glyph === "bauble" && <>
        <path d="M17.5 10.5V8a2.5 2.5 0 0 1 5 0v2.5" fill="none" stroke="#835227" strokeWidth="1.55" />
        <circle cx="20" cy="24" r="12.9" fill={color} stroke="#263642" strokeOpacity=".38" strokeWidth="1.15" />
        <path d="M31 17.4a12.7 12.7 0 0 1-19.3 16.2 12.7 12.7 0 0 0 19.3-16.2Z" fill="#102b3d" opacity=".24" />
        <path d="M12.9 21.9c.6-2.5 2.4-4.6 4.7-5.5" fill="none" stroke="white" strokeLinecap="round" strokeWidth="2.4" opacity=".78" />
        <rect x="15.7" y="9" width="8.6" height="4.5" rx="1.2" fill="#e8ae61" stroke="#966020" strokeWidth=".95" />
      </>}
      {glyph === "star" && <>
        <path d="m20 3.6 4.9 10.5 11.7 1.2-8.7 8.1 2.5 11.7L20 29.3 9.6 35.1l2.5-11.7-8.7-8.1 11.7-1.2Z" fill="#ffd068" stroke="#88521a" strokeWidth="1.3" strokeLinejoin="round" />
        <path d="M20 3.6v16.6l-4.9-6.1-11.7 1.2L20 20.2 9.6 35.1 20 29.3v-9.1l10.4 14.9-2.5-11.7-7.9-3.2 16.6-4.9-11.7-1.2Z" fill="#a85818" opacity=".26" />
        <path d="M20 6.3v13.9L6.7 15.9l9.8-.9Z" fill="#fff8d1" opacity=".84" />
      </>}
      {glyph === "coin" && <>
        <circle cx="20" cy="21.7" r="15.4" fill="#85431f" />
        <circle cx="20" cy="19.8" r="14.9" fill="#bd712e" stroke="#8c4821" strokeWidth="1.15" />
        <circle cx="20" cy="19.8" r="11.4" fill="#da984e" stroke="#ffe5af" strokeWidth="1.55" strokeDasharray="1.2 2.6" />
        <circle cx="20" cy="15" r="2" fill="#fff1cc" />
        <path d="M20 18v4.3m-4.2-2.7 4.2 1.1 4.2-1.1M20 22l-2.7 3.7M20 22l2.7 3.7" fill="none" stroke="#fff1cc" strokeWidth="2.2" strokeLinecap="round" />
      </>}
      {glyph === "lights" && <>
        <path d="M4 15c8 5.5 23 5.5 32 0" fill="none" stroke="#2e6c55" strokeWidth="2.1" strokeLinecap="round" />
        <path d="m10 17-1 5m11-3v5m10-7 1 5" stroke="#2e6c55" strokeWidth="1.7" />
        <ellipse cx="9" cy="25" rx="3.8" ry="5" fill="#ed6075" stroke="#9d2d47" />
        <ellipse cx="20" cy="27" rx="3.8" ry="5" fill="#ffd577" stroke="#a36827" />
        <ellipse cx="31" cy="25" rx="3.8" ry="5" fill="#5cd6af" stroke="#2a7e70" />
      </>}
      {glyph === "tinsel" && <>
        <path d="M6 30c-2 1-2-3 1-4 5-1 10 2 13-1 3-4-15-5-14-10 1-5 15 1 21-2l4-3" fill="none" stroke="#b16d27" strokeWidth="5.3" strokeLinecap="round" />
        <path d="M6 29c-2 1-2-3 1-4 5-1 10 2 13-1 3-4-15-5-14-10 1-5 15 1 21-2l4-3" fill="none" stroke="#ffd16e" strokeWidth="3.6" strokeLinecap="round" />
        <path d="M32 19v10m-5-5h10m-19 5v6m-3-3h6" stroke="#ac6a2a" strokeWidth="1.15" strokeLinecap="round" />
      </>}
      {glyph === "crown" && <>
        <path d="m6 13 7 6 7-10 7 10 7-6-3.4 17H9.4Z" fill="#ffd071" stroke="#995921" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M9.7 25.5h20.6v4.8H9.7Z" fill="#eda94e" stroke="#995921" strokeWidth="1.2" />
        <path d="m20 17 2.7 3.2-2.7 3.2-2.7-3.2Z" fill="#b42d51" />
        <path d="M6 11v2m14-6v2m14 2v2" stroke="#995921" strokeLinecap="round" strokeWidth="2" />
      </>}
    </svg>
  );
}
