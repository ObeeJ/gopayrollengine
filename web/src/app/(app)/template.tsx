// A template (unlike a layout) remounts on every navigation, so each page's sections
// spring in one after another. See .page-in in globals.css.
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-in">{children}</div>;
}
