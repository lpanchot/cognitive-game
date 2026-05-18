"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Mode = "free" | "competitive";
type ShapeKind = "triangle" | "square" | "hexagon";
type Stage = "idle" | "instructions" | "countdown" | "playing" | "result";

const TOTAL_ROUNDS = 20;
const MISTAKE_PENALTY_MS = 2000;
const SHAPES: ShapeKind[] = ["triangle", "square", "hexagon"];

export function ShapeSortingGame({
  mode,
  sessionToken,
  onResult,
  onAttemptUsed,
  disabled,
}: {
  mode: Mode;
  sessionToken?: string | null;
  onResult?: (r: { score: number; rawTime: number; mistakes: number; isValid: boolean }) => void;
  onAttemptUsed?: () => void;
  disabled?: boolean;
}) {
  const [stage, setStage] = useState<Stage>("idle");
  const [countdown, setCountdown] = useState(3);
  const [currentShape, setCurrentShape] = useState<ShapeKind>("triangle");
  const [roundsLeft, setRoundsLeft] = useState(TOTAL_ROUNDS);
  const [mistakes, setMistakes] = useState(0);
  const [rawTime, setRawTime] = useState(0);
  const startedAtRef = useRef<number | null>(null);
  const stageRef = useRef<Stage>("idle");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    stageRef.current = stage;
  }, [stage]);

  // Active drag state.
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const containerRefs = useRef<Record<ShapeKind, HTMLDivElement | null>>({
    triangle: null,
    square: null,
    hexagon: null,
  });
  const [feedback, setFeedback] = useState<"correct" | "wrong" | null>(null);

  const begin = useCallback(() => {
    setStage("countdown");
    setCountdown(3);
    setMistakes(0);
    setRoundsLeft(TOTAL_ROUNDS);
    setRawTime(0);
    let n = 3;
    const tick = () => {
      n -= 1;
      if (n <= 0) {
        setCountdown(0);
        startedAtRef.current = performance.now();
        nextShape();
        setStage("playing");
      } else {
        setCountdown(n);
        timerRef.current = setTimeout(tick, 800);
      }
    };
    timerRef.current = setTimeout(tick, 800);
  }, []);

  const nextShape = () => {
    const idx = Math.floor(Math.random() * SHAPES.length);
    setCurrentShape(SHAPES[idx]);
  };

  const onDrop = (target: ShapeKind) => {
    if (stageRef.current !== "playing") return;
    if (target === currentShape) {
      setFeedback("correct");
      setRoundsLeft((r) => {
        const next = r - 1;
        if (next <= 0) {
          finishRound();
        } else {
          setTimeout(() => {
            setFeedback(null);
            nextShape();
          }, 120);
        }
        return next;
      });
    } else {
      setMistakes((m) => m + 1);
      setFeedback("wrong");
      setTimeout(() => setFeedback(null), 250);
    }
  };

  const finishRound = () => {
    const end = performance.now();
    const raw = Math.round(end - (startedAtRef.current ?? end));
    setRawTime(raw);
    setStage("result");
    submit(raw);
  };

  async function submit(raw: number) {
    const score = raw + mistakes * MISTAKE_PENALTY_MS;
    try {
      const res = await fetch(`/api/games/shape-sorting/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          score,
          rawTime: raw,
          mistakes,
          sessionToken: mode === "competitive" ? sessionToken : undefined,
          startedAt: startedAtRef.current
            ? Math.floor(performance.timeOrigin + startedAtRef.current)
            : undefined,
          endedAt: Math.floor(Date.now()),
        }),
      });
      const data = await res.json();
      onResult?.({ score, rawTime: raw, mistakes, isValid: data.isValid !== false });
      if (mode === "competitive") onAttemptUsed?.();
    } catch (err) {
      console.error(err);
    }
  }

  // --- pointer-based dragging (works on mouse + touch) ---
  const dragOriginRef = useRef<{ x: number; y: number } | null>(null);
  const onPointerDownShape = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stage !== "playing") return;
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    dragOriginRef.current = { x: e.clientX, y: e.clientY };
    setDrag({ x: e.clientX, y: e.clientY });
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragOriginRef.current) return;
    setDrag({ x: e.clientX, y: e.clientY });
  };
  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragOriginRef.current) return;
    const x = e.clientX;
    const y = e.clientY;
    const hit = hitTestContainers(x, y);
    dragOriginRef.current = null;
    setDrag(null);
    if (hit) onDrop(hit);
  };

  const hitTestContainers = (x: number, y: number): ShapeKind | null => {
    for (const k of SHAPES) {
      const el = containerRefs.current[k];
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return k;
    }
    return null;
  };

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );

  const score = rawTime + mistakes * MISTAKE_PENALTY_MS;
  const progress = (TOTAL_ROUNDS - roundsLeft) / TOTAL_ROUNDS;

  return (
    <div className="cg-card overflow-hidden">
      <div className="cg-stage relative aspect-[16/10] select-none">
        {stage === "idle" && (
          <Overlay>
            <h2 className="text-white text-2xl font-semibold">Shape Sorting Challenge</h2>
            <p className="text-ink-300 max-w-md text-center">
              Drag each shape into the matching container. {TOTAL_ROUNDS} shapes total. Mistakes add a
              2-second penalty. Lower score wins.
            </p>
            <button
              disabled={disabled}
              onClick={() => setStage("instructions")}
              className="cg-btn-primary px-6"
            >
              Start
            </button>
          </Overlay>
        )}

        {stage === "instructions" && (
          <Overlay>
            <p className="text-ink-300 text-lg max-w-md text-center">
              “Drag each shape into the matching container as quickly and accurately as possible.”
            </p>
            <button onClick={begin} className="cg-btn-primary px-6">
              Begin
            </button>
          </Overlay>
        )}

        {stage === "countdown" && (
          <Overlay>
            <div className="text-white text-7xl font-bold tabular-nums">
              {countdown > 0 ? countdown : "GO"}
            </div>
          </Overlay>
        )}

        {stage === "playing" && (
          <div
            className="absolute inset-0 flex flex-col"
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          >
            {/* HUD */}
            <div className="flex justify-between items-center text-ink-300 text-sm px-5 pt-3">
              <span>
                Shape{" "}
                <span className="tabular-nums text-white">{TOTAL_ROUNDS - roundsLeft + 1}</span> /{" "}
                {TOTAL_ROUNDS}
              </span>
              <span>
                Mistakes:{" "}
                <span className="tabular-nums text-white">{mistakes}</span>
              </span>
            </div>
            <div className="h-1 bg-ink-700/60 mx-5 mt-2 rounded-full overflow-hidden">
              <div
                className="h-full bg-accent transition-all"
                style={{ width: `${progress * 100}%` }}
              />
            </div>

            {/* Containers */}
            <div className="flex-1 grid grid-cols-3 gap-3 px-5 pt-4">
              {SHAPES.map((k) => (
                <div
                  key={k}
                  ref={(el) => (containerRefs.current[k] = el)}
                  className={`rounded-2xl border-2 border-dashed flex items-center justify-center text-white/70 text-xs uppercase tracking-wide transition-colors ${
                    feedback === "correct" && k === currentShape
                      ? "border-green-400 bg-green-400/10"
                      : feedback === "wrong" && k === currentShape
                      ? "border-red-400 bg-red-400/10"
                      : "border-ink-600"
                  }`}
                >
                  <div className="flex flex-col items-center gap-2 opacity-70 pointer-events-none">
                    <Shape kind={k} size={42} />
                    <span>{k}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Draggable current shape */}
            <div className="h-[110px] flex items-center justify-center relative">
              {drag ? null : (
                <div
                  onPointerDown={onPointerDownShape}
                  className="cursor-grab active:cursor-grabbing"
                  aria-label={`Drag the ${currentShape} into its container`}
                >
                  <Shape kind={currentShape} size={70} active />
                </div>
              )}
              {drag && (
                <div
                  className="fixed pointer-events-none z-10"
                  style={{
                    left: drag.x,
                    top: drag.y,
                    transform: "translate(-50%, -50%)",
                  }}
                >
                  <Shape kind={currentShape} size={70} active />
                </div>
              )}
            </div>
          </div>
        )}

        {stage === "result" && (
          <Overlay>
            <div className="text-ink-300 text-sm uppercase tracking-wide">Final score</div>
            <div className="text-white text-6xl font-bold tabular-nums">
              {(score / 1000).toFixed(2)}s
            </div>
            <div className="text-ink-300 text-sm">
              Raw time {(rawTime / 1000).toFixed(2)}s • {mistakes} mistake
              {mistakes === 1 ? "" : "s"}
            </div>
            <p className="text-ink-300 max-w-md text-center">
              {mode === "free"
                ? "Free play — your score is shown locally only. Sign up to compete."
                : "Submitted to this month's leaderboard."}
            </p>
            <button onClick={begin} className="cg-btn-secondary">
              Play again
            </button>
          </Overlay>
        )}
      </div>
    </div>
  );
}

function Overlay({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-6 text-center">
      {children}
    </div>
  );
}

function Shape({ kind, size, active }: { kind: ShapeKind; size: number; active?: boolean }) {
  const fill = active ? "#5b6cff" : "#646475";
  const stroke = active ? "#a5b0ff" : "#8a8a9b";
  if (kind === "triangle") {
    return (
      <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden>
        <polygon points="50,10 90,85 10,85" fill={fill} stroke={stroke} strokeWidth="3" />
      </svg>
    );
  }
  if (kind === "square") {
    return (
      <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden>
        <rect x="15" y="15" width="70" height="70" rx="8" fill={fill} stroke={stroke} strokeWidth="3" />
      </svg>
    );
  }
  // hexagon
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden>
      <polygon
        points="50,8 88,30 88,70 50,92 12,70 12,30"
        fill={fill}
        stroke={stroke}
        strokeWidth="3"
      />
    </svg>
  );
}
