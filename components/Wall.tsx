import Icon from "./Icon";

// Reels, pictures and profiles drifting down, like downloads.
const COLUMNS = [
  ["reel orange", "photo sand", "card", "photo pink"],
  ["photo blue", "reel ink", "photo orange", "card"],
  ["card", "reel pink", "photo sky", "reel blue"],
];
export function Tile({ kind }: { kind: string }) {
  if (kind === "card") return <div className="tile card-tile"><i /><b /><b /><b /></div>;
  return <div className={`tile ${kind}`}><Icon name={kind.startsWith("reel") ? "play" : "person"} size={kind.startsWith("reel") ? 34 : 52} /></div>;
}
export default function Wall() {
  return (
    <div className="wall" aria-hidden="true">
      {COLUMNS.map((column, i) => <div key={i} className="wall-col">{[...column, ...column].map((kind, j) => <Tile key={j} kind={kind} />)}</div>)}
    </div>
  );
}
