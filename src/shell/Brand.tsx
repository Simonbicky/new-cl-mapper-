/** The app's mark: three frames, as on its icon. */
export const Mark = ({ size = 32 }: { size?: number }) => (
  <svg className="mark" viewBox="0 0 34 24" height={size} width={(size * 34) / 24} fill="none" strokeWidth="1.8" strokeLinejoin="round" aria-hidden>
    <path d="M2 2h8v20H2zM24 2h8v20h-8z" stroke="#8a909c" /><path d="M13 2h8v20h-8z" stroke="#f5b04c" />
  </svg>
);
export const Brand = () => <><Mark size={22} /><span className="brand-name">Tree Frames</span></>;
