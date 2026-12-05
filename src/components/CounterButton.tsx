import { useEffect, useId, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { motion, useAnimationControls } from "framer-motion";
import { number } from "../utils/date";
import { ringBeads, stringBeads } from "../utils/mala";
import { malaGeometry } from "../utils/malaGeometry";

const reducedMotionQuery = "(prefers-reduced-motion: reduce)";

function subscribeToMotionPreference(onChange: () => void) {
  const media = window.matchMedia(reducedMotionQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function prefersReducedMotion() {
  return window.matchMedia(reducedMotionQuery).matches;
}

function Guru({ controls }: { controls: ReturnType<typeof useAnimationControls> }) {
  return (
    <g className="mala-guru">
      <circle r="20" className="guru-bead" />
      <path className="guru-cap" d="M-12 -17 Q-9 -27 0 -29 Q9 -27 12 -17 Q0 -11 -12 -17 Z M0 -29 Q-6 -23 0 -17 Q6 -23 0 -29" />
      <motion.g className="guru-tassel" animate={controls} style={{ transformOrigin: "0px 19px" }}>
        <path className="guru-knot" d="M-7 19 Q0 25 7 19 L6 26 Q0 30 -6 26 Z" />
        <path d="M-5 26 Q-9 44 -12 54 M-3 27 Q-5 47 -7 59 M0 28 L0 61 M3 27 Q5 47 7 59 M5 26 Q9 44 12 54" />
      </motion.g>
    </g>
  );
}

export function CounterButton({ count, target, rounds, style, glow, textSize, disabled, onClick }: {
  count: number; target: number; rounds: number; style: "gold" | "jade" | "wood"; glow: boolean; textSize: number; disabled?: boolean; onClick: () => void;
}) {
  const [view, setView] = useState<"string" | "ring">("string");
  const reducedMotion = useSyncExternalStore(subscribeToMotionPreference, prefersReducedMotion, () => false);
  const controls = useAnimationControls();
  const previousRounds = useRef(rounds);
  const gradient = useId();
  const glowId = useId();
  const rosewoodId = useId();
  const goldId = useId();
  const haloId = useId();
  const formattedCount = number(count);

  useEffect(() => {
    if (reducedMotion) {
      controls.stop();
      controls.set({ rotate: 0 });
    }
    if (rounds > previousRounds.current && !reducedMotion) {
      controls.set({ rotate: -14 });
      void controls.start({ rotate: 0, transition: { type: "spring", stiffness: 160, damping: 9 } });
    }
    previousRounds.current = rounds;
  }, [rounds, controls, reducedMotion]);

  const ring = ringBeads(count, target);
  const string = stringBeads(count, target, rounds);
  const radius = Math.min(18, 440 / ring.length);
  const thread = string.map(({ offset }, index) => {
    const { x, y } = malaGeometry(offset);
    return `${index === 0 ? "M" : "L"}${195 + x} ${40 + y}`;
  }).join(" ");

  return (
    <div className="bead-orbit" data-style={style} data-glow={glow} data-view={view}>
      <button className="bead-button" type="button" onClick={onClick} disabled={disabled} aria-label="ပုတီး တစ်ကြိမ်စိပ်မည်">
      <span className={`mala-display mala-display-${view}`} aria-hidden="true">
        <svg className={view === "string" ? "mala-string-svg" : "mala-ring-svg"} viewBox={view === "string" ? "0 0 390 190" : "0 0 400 420"}>
          <defs>
            <radialGradient id={gradient} cx="30%" cy="25%">
              <stop offset="0" className="mala-wood-highlight" />
              <stop offset="1" className="mala-wood-shadow" />
            </radialGradient>
            <radialGradient id={rosewoodId} cx="32%" cy="28%">
              <stop offset="0" className="mala-rosewood-0" />
              <stop offset="22%" className="mala-rosewood-1" />
              <stop offset="58%" className="mala-rosewood-2" />
              <stop offset="100%" className="mala-rosewood-3" />
            </radialGradient>
            <radialGradient id={goldId} cx="32%" cy="28%">
              <stop offset="0" className="mala-gold-0" />
              <stop offset="25%" className="mala-gold-1" />
              <stop offset="60%" className="mala-gold-2" />
              <stop offset="100%" className="mala-gold-3" />
            </radialGradient>
            <radialGradient id={haloId}>
              <stop offset="0" className="mala-halo-center" />
              <stop offset="100%" className="mala-halo-edge" />
            </radialGradient>
            <filter id={glowId} x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
          </defs>
          {view === "ring" ? (
            <>
              <circle className="mala-thread" cx="200" cy="210" r="167" />
              {ring.map(({ position, spacer }) => {
                const angle = position * 2 * Math.PI / (ring.length + 1) - Math.PI / 2;
                return <circle key={position} className="mala-wood" fill={`url(#${gradient})`} cx={200 + 167 * Math.cos(angle)} cy={210 + 167 * Math.sin(angle)} r={radius * (spacer ? 1.25 : 1)} />;
              })}
              <g filter={glow ? `url(#${glowId})` : undefined}>
                {ring.filter(bead => bead.lit).map(({ position, current, spacer }) => {
                  const angle = position * 2 * Math.PI / (ring.length + 1) - Math.PI / 2;
                  return <circle key={position} className={current ? "mala-lit mala-current" : "mala-lit"} cx={200 + 167 * Math.cos(angle)} cy={210 + 167 * Math.sin(angle)} r={radius * (spacer ? 1.25 : 1)} />;
                })}
              </g>
              {ring.filter(bead => bead.current).map(({ position, spacer }) => {
                const angle = position * 2 * Math.PI / (ring.length + 1) - Math.PI / 2;
                return <circle key={position} className="mala-current-marker" cx={200 + 167 * Math.cos(angle)} cy={210 + 167 * Math.sin(angle)} r={radius * (spacer ? 1.25 : 1) + 2.5} />;
              })}
              <g transform="translate(200 43)"><Guru controls={controls} /></g>
            </>
          ) : (
            <>
              <path className="mala-string-thread" d={thread} />
              {string.map(bead => {
                const geometry = malaGeometry(bead.offset);
                const beadRadius = bead.guru ? 34.8 : 29;
                return (
                  <motion.g
                    key={bead.key}
                    className="mala-string-bead"
                    data-offset={bead.offset}
                    data-guru={bead.guru || undefined}
                    initial={false}
                    animate={{
                      x: 195 + geometry.x,
                      y: 40 + geometry.y,
                      rotate: geometry.rotation,
                      opacity: geometry.opacity,
                      scale: bead.current && !reducedMotion ? [1, 1.25, 1.12] : bead.guru ? (bead.current ? 1.12 : 1) : geometry.scale,
                    }}
                    transition={reducedMotion ? { duration: 0 } : {
                      type: "spring", stiffness: 260, damping: 26, mass: 0.8,
                      scale: bead.current ? { duration: 0.3, times: [0, 0.5, 1] } : undefined,
                    }}
                    style={{ originX: 0, originY: 0, transformBox: "view-box" }}
                  >
                    <ellipse className="mala-contact-shadow" cy={beadRadius + 3} rx={beadRadius * 0.8} ry="4" />
                    <motion.circle fill={`url(#${haloId})`} r={beadRadius * 1.8} initial={false} animate={{ opacity: glow && (bead.lit || bead.current) ? (bead.current ? 1 : 0.45) : 0 }} transition={{ duration: reducedMotion ? 0 : 0.2 }} />
                    <circle className="mala-string-wood" fill={`url(#${rosewoodId})`} r={beadRadius} />
                    <motion.circle className="mala-string-gold" fill={`url(#${goldId})`} r={beadRadius} initial={false} animate={{ opacity: bead.lit || bead.current ? 1 : 0 }} transition={{ duration: reducedMotion ? 0 : 0.2 }} />
                    <motion.circle className="mala-string-sheen" r={beadRadius} initial={false} animate={{ opacity: bead.current ? 0.2 : 0 }} transition={{ duration: reducedMotion ? 0 : 0.2 }} />
                    <ellipse className="mala-specular" cx={-beadRadius * 0.36} cy={-beadRadius * 0.45} rx={beadRadius * 0.22} ry={beadRadius * 0.12} transform={`rotate(-25 ${-beadRadius * 0.36} ${-beadRadius * 0.45})`} />
                    {bead.spacer && <circle className="mala-spacer-rim" r={beadRadius + 2} />}
                    {bead.guru && (
                      <>
                        <g transform={`translate(0 ${-beadRadius})`}>
                          <path className="guru-cap" d="M-10 4 Q-8 -5 0 -9 Q8 -5 10 4 Q0 8 -10 4 Z M0 -9 Q-5 -3 0 4 Q5 -3 0 -9" />
                        </g>
                        <g transform={`translate(0 ${beadRadius})`}>
                          <motion.g className="guru-tassel mala-string-tassel" animate={controls} style={{ transformOrigin: "0px 0px" }}>
                            <path className="guru-knot" d="M-7 0 Q0 5 7 0 L6 7 Q0 11 -6 7 Z" />
                            {Array.from({ length: 14 }, (_, index) => {
                              const x = index - 6.5;
                              return <path key={index} d={`M${x * 0.75} 7 Q${x} 23 ${x * 1.2} 36`} />;
                            })}
                          </motion.g>
                        </g>
                      </>
                    )}
                  </motion.g>
                );
              })}
            </>
          )}
        </svg>
        <span className="bead-inner">
          {view === "string" && <span className="bead-label">ယခုပတ်</span>}
          <strong className="bead-count" style={{ "--count-length": formattedCount.length, "--count-size": `${72 * textSize / 20}px` } as CSSProperties}>{formattedCount}</strong>
          <span className="bead-target">/ {number(target)}</span>
          <span className="bead-hint">နှိပ်၍ စိပ်ပါ</span>
        </span>
        {view === "string" && <span className="mala-progress"><span style={{ transform: `scaleX(${count / target})` }} /></span>}
      </span>
      </button>
      <div className="mala-view-switch" role="group" aria-label="ပုတီးပုံစံ">
        <button type="button" aria-pressed={view === "string"} onClick={() => setView("string")}>ပုတီးကြိုး</button>
        <button type="button" aria-pressed={view === "ring"} onClick={() => setView("ring")}>ပုတီးဝိုင်း</button>
      </div>
      <span className="sr-only" aria-live="polite">ယခုပတ် {number(count)} / {number(target)}</span>
    </div>
  );
}
