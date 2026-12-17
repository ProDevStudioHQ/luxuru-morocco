/** Re-mounts on every navigation, so each page's content fades up (CSS-only page transition). */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
