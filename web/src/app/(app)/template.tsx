// A template (unlike a layout) remounts on every navigation, so each page
// fades and rises in. It is the cheapest way to animate every route change.
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="rise">{children}</div>;
}
