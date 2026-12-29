import { ARROW, LETTERS } from "./Logo";
import { Tile } from "./Wall";

// Each letter is one or more shapes. Group them by where they start, left to right: e a s y s a e.
const EDGES = [0, 600, 1170, 1700, 2270, 2800, 4000, 5000];
const shapes = LETTERS.split(/(?=M)/);
const letters = EDGES.slice(1).map((end, i) => shapes.filter((s) => { const x = parseFloat(s.slice(1)); return x >= EDGES[i] && x < end; }).join(""));

const TILES = [["reel orange", "-31vw", "-24deg"], ["photo pink", "31vw", "22deg"], ["card", "0vw", "10deg"]];
const RAIN = [8, 24, 41, 63, 78, 92];

/**
 * Runs before the page is drawn. Plays the splash once per launch, on phones only.
 * It ends with the last animation, on a tap, or after 5 seconds whatever happens.
 */
const START = `(function(){try{
var d=document,h=d.documentElement;
if(!matchMedia("(max-width:820px)").matches||matchMedia("(prefers-reduced-motion:reduce)").matches||sessionStorage.getItem("splash"))return;
sessionStorage.setItem("splash","1");
var bar=d.createElement("meta");bar.name="theme-color";bar.content="#11141C";d.head.prepend(bar);
h.setAttribute("data-splash","");
function end(){h.removeAttribute("data-splash");bar.remove();d.removeEventListener("animationend",last);d.removeEventListener("click",tap)}
function last(e){if(e.animationName==="splash-out")end()}
function tap(e){if(e.target.closest(".splash"))end()}
d.addEventListener("animationend",last);d.addEventListener("click",tap);setTimeout(end,5000);
}catch(e){}})()`;

/** Opening animation: tiles fall in, become the arrow, and the arrow lands in the name. Styles are in globals.css. */
export default function Splash() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: START }} />
      <div className="splash" aria-hidden="true">
        <div className="splash-color" />
        <div className="splash-dark">
          <div className="splash-glow" />
          <div className="splash-rain">{RAIN.map((left, i) => <i key={left} style={{ left: `${left}%`, animationDelay: `${(i * 0.37) % 0.8 - 0.4}s` }} />)}</div>
          {TILES.map(([kind, from, turn], i) => (
            <div key={kind} className="splash-tile" style={{ "--from": from, "--turn": turn, animationDelay: `${i * 0.05}s` } as React.CSSProperties}><Tile kind={kind} /></div>
          ))}
          <span className="splash-ring" /><span className="splash-ring" />
          <svg className="splash-logo" viewBox="0 -800 4547 1080" fill="none">
            {letters.map((d, i) => <path key={i} className="splash-letter" fill="currentColor" d={d} style={{ animationDelay: `${1.3 + (6 - i) * 0.05}s` }} />)}
            <path className="splash-arrow" stroke="var(--arrow)" strokeWidth="132" strokeLinecap="round" strokeLinejoin="round" d={ARROW} />
          </svg>
        </div>
      </div>
    </>
  );
}
