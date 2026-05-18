"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Mode = "free" | "competitive";
type Stage =
  | "idle"
  | "instructions"
  | "countdown"
  | "playing"
  | "result"
  | "fail";

export function ReactionTimeGame({
  mode,
  sessionToken,
  onResult,
  onAttemptUsed,
  disabled,
}: {
  mode: Mode;
  sessionToken?: string | null;
  onResult?: (r: { score: number; isValid: boolean; reason?: string }) => void;
  onAttemptUsed?: () => void;
  disabled?: boolean;
}) {
  const [stage, setStage] = useState<Stage>("idle");
  const [countdown, setCountdown] = useState(3);
  const [score, setScore] = useState<number | null>(null);
  const [failReason, setFailReason] = useState<string>("");
  const [circles, setCircles] = useState<Circle[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const startedAtRef = useRef<number | null>(null);
  const redShownAtRef = useRef<number | null>(null);
  const timerRefs = useRef<ReturnType<typeof setTimeout>[]>([]);
  const stageRef = useRef<Stage>("idle");
  useEffect(() => {
    stageRef.current = stage;
  }, [stage]);

  const clearTimers = () => {
    timerRefs.current.forEach(clearTimeout);
    timerRefs.current = [];
  };

  useEffect(() => () => clearTimers(), []);

  const begin = useCallback(() => {
    setStage("countdown");
    setCountdown(3);
    setScore(null);
    setFailReason("");
    setCircles([]);
    let n = 3;
    const tick = () => {
      n -= 1;
      if (n <= 0) {
        setCountdown(0);
        startRound();
      } else {
        setCountdown(n);
        timerRefs.current.push(setTimeout(tick, 800));
      }
    };
    timerRefs.current.push(setTimeout(tick, 800));
  }, []);

  const startRound = useCallback(() => {
    setStage("playing");
    startedAtRef.current = performance.now();
    // Schedule 4–8 neutral circles before the red one.
    const neutralCount = 4 + Math.floor(Math.random() * 5);
    let delay = 500;
    for (let i = 0; i < neutralCount; i++) {
      const at = delay;
      timerRefs.current.push(
        setTimeout(() => {
          spawnCircle("neutral");
        }, at),
      );
      delay += 350 + Math.floor(Math.random() * 350);
    }
    // Red circle:
    timerRefs.current.push(
      setTimeout(() => {
        redShownAtRef.current = performance.now();
        spawnCircle("red");
      }, delay),
    );
    // Auto-fail if no click within 3s after red.
    timerRefs.current.push(
      setTimeout(() => {
        if (stageRef.current === "playing") {
          fail("Too slow — you didn't click in time.");
        }
      }, delay + 3000),
    );
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const spawnCircle = (kind: "neutral" | "red") => {
    setCircles((prev) => {
      const id = Math.random().toString(36).slice(2);
      const c: Circle = {
        id,
        kind,
        x: 8 + Math.random() * 84,
        y: 12 + Math.random() * 76,
        size: 36 + Math.random() * 28,
      };
      // Auto-remove neutrals after ~1.2s.
      if (kind === "neutral") {
        timerRefs.current.push(
          setTimeout(() => {
            setCircles((cur) => cur.filter((x) => x.id !== id));
          }, 1100 + Math.random() * 300),
        );
      }
      return [...prev, c];
    });
  };

  const fail = (reason: string) => {
    clearTimers();
    setFailReason(reason);
    setStage("fail");
    submit({ score: 0, isValid: false, reason });
  };

  const onCircleClick = (c: Circle) => {
    if (stage !== "playing") return;
    if (c.kind !== "red") {
      fail("Wrong circle — only click the RED one.");
      return;
    }
    const t = performance.now();
    const rt = Math.round(t - (redShownAtRef.current ?? t));
    clearTimers();
    setScore(rt);
    setStage("result");
    submit({ score: rt, isValid: true });
  };

  const onStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    // Clicking the stage (not a circle) before red appears = fail.
    if (stage !== "playing") return;
    if ((e.target as HTMLElement).closest("[data-circle]")) return;
    if (redShownAtRef.current == null) {
      fail("You clicked too early — wait for the RED circle.");
    }
  };

  async function submit(args: { score: number; isValid: boolean; reason?: string }) {
    if (submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/games/reaction-time/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          score: args.score,
          sessionToken: mode === "competitive" ? sessionToken : undefined,
          startedAt: startedAtRef.current ? Math.floor(performance.timeOrigin + startedAtRef.current) : undefined,
          endedAt: Math.floor(Date.now()),
        }),
      });
      const data = await res.json();
      onResult?.({ score: args.score, isValid: args.isValid && data.isValid !== false, reason: args.reason ?? data.invalidReason });
      if (mode === "competitive") onAttemptUsed?.();
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="cg-card overflow-hidden">
      <div
        className="cg-stage relative aspect-[16/10] cursor-pointer select-none"
        onClick={onStageClick}
        role="application"
        aria-label="Reaction time game"
      >
        {stage === "idle" && (
          <Overlay>
            <h2 className="text-white text-2xl font-semibold">Reaction Time Challenge</h2>
            <p className="text-ink-300 max-w-md text-center">
              Wait for the <span className="text-red-400 font-semibold">red circle</span> to appear,
              then click it as fast as you can. Click early or on the wrong circle and the attempt fails.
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
              “Wait for the red circle. Click as fast as you can when it appears.”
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

        {stage === "playing" &&
          circles.map((c) => (
            <button
              key={c.id}
              data-circle
              onClick={(e) => {
                e.stopPropagation();
                onCircleClick(c);
              }}
              style={{
                left: `${c.x}%`,
                top: `${c.y}%`,
                width: c.size,
                height: c.size,
                transform: "translate(-50%, -50%)",
              }}
              className={`absolute rounded-full transition-opacity ${
                c.kind === "red"
                  ? "bg-red-500 shadow-[0_0_24px_rgba(239,68,68,0.7)]"
                  : "bg-ink-400/70"
              }`}
              aria-label={c.kind === "red" ? "Target" : "Distractor"}
            />
          ))}

        {stage === "result" && (
          <Overlay>
            <div className="text-ink-300 text-sm uppercase tracking-wide">Reaction time</div>
            <div className="text-white text-6xl font-bold tabular-nums">{score} ms</div>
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

        {stage === "fail" && (
          <Overlay>
            <div className="text-red-400 text-sm uppercase tracking-wide">Attempt failed</div>
            <div className="text-white text-3xl font-semibold text-center max-w-md">{failReason}</div>
            <button onClick={begin} className="cg-btn-secondary">
              Try again
            </button>
          </Overlay>
        )}
      </div>
    </div>
  );
}

type Circle = { id: string; kind: "neutral" | "red"; x: number; y: number; size: number };

function Overlay({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-6 text-center">
      {children}
    </div>
  );
}
