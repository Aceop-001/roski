/** (7) Wireframe passport card: an isometric line drawing of a passport, drawn in once (stroke-dash). Decorative. */
export function WireCard({ className }: { className?: string }) {
  const d = "M40 60 L200 20 L300 70 L140 110 Z M40 60 L40 80 L140 130 L140 110 M140 130 L300 90 L300 70";
  return (
    <svg aria-hidden="true" viewBox="0 0 340 150" className={className}>
      <path d={d} fill="none" stroke="rgba(11,11,12,.55)" strokeWidth="1.2" className="wire-draw" />
      <path d="M150 52 L230 34 M155 64 L250 42 M160 76 L215 63" stroke="rgba(11,11,12,.35)" strokeWidth="1" className="wire-draw" />
      <ellipse cx="105" cy="78" rx="22" ry="11" fill="none" stroke="#c8342b" strokeWidth="1.2" className="wire-draw" />
      {[[40, 60], [200, 20], [300, 70], [140, 110], [40, 80], [140, 130], [300, 90]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2.2" fill="#0b0b0c" fillOpacity=".6" />)}
    </svg>
  );
}
