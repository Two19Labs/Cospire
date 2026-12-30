"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import { Icon } from "@/features/auth/components/icon";
import { SubmitButton } from "@/shared/ui";

import { startAttemptAction } from "../actions/attempt-actions";
import { deviceHelp, openDevices, type Opened } from "../setup-check";
import { ExamFrame } from "./exam-frame";
import { enterFullscreen, FullscreenOnSubmit } from "./fullscreen";
import { TouchFlag } from "./touch-flag";
import styles from "./exam.module.css";

function stopTracks(stream: MediaStream) {
  for (const track of stream.getTracks()) track.stop();
}

// The camera and microphone, open only while this screen is up. `stop` also
// bumps `run`, so a permission granted after the student has moved on is
// stopped the moment it arrives.
function useDevices(wanted: boolean) {
  const [opened, setOpened] = useState<Opened<MediaStream> | null>(null);
  const run = useRef(0);
  const streams = useRef<MediaStream[]>([]);

  const stop = useCallback(() => {
    run.current += 1;
    streams.current.forEach(stopTracks);
    streams.current = [];
  }, []);

  const check = useCallback(async () => {
    stop();
    const mine = run.current;
    setOpened(null);
    const media = navigator.mediaDevices;
    // Each stream is known the moment it opens, so leaving while the other
    // device is still being asked for turns this one off too.
    const open = async (constraints: MediaStreamConstraints) => {
      const gone = () => mine !== run.current;
      if (gone()) throw new DOMException("Left the check", "AbortError");
      const stream = await media.getUserMedia(constraints);
      if (gone()) {
        stopTracks(stream);
        throw new DOMException("Left the check", "AbortError");
      }
      streams.current.push(stream);
      return stream;
    };
    const result = await openDevices(typeof media?.getUserMedia === "function" ? open : undefined);
    if (mine === run.current) setOpened(result);
  }, [stop]);

  useEffect(() => {
    if (!wanted) return;
    void check();
    // Leaving the page does not unmount; coming back from the browser's cache
    // does not mount again.
    const back = (event: PageTransitionEvent) => {
      if (event.persisted) void check();
    };
    window.addEventListener("pagehide", stop);
    window.addEventListener("pageshow", back);
    return () => {
      window.removeEventListener("pagehide", stop);
      window.removeEventListener("pageshow", back);
      stop();
    };
  }, [wanted, check, stop]);

  return { check, opened, stop };
}

// A bar that moves with the voice: read off the live stream, kept nowhere.
function Level({ stream }: { stream: MediaStream }) {
  const bar = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (typeof AudioContext === "undefined") return;
    const context = new AudioContext();
    const analyser = context.createAnalyser();
    context.createMediaStreamSource(stream).connect(analyser);
    void context.resume().catch(() => undefined);
    const samples = new Uint8Array(analyser.fftSize);
    let frame = 0;
    const draw = () => {
      analyser.getByteTimeDomainData(samples);
      let peak = 0;
      for (const sample of samples) peak = Math.max(peak, Math.abs(sample - 128));
      if (bar.current) bar.current.style.width = `${Math.min(100, (peak / 64) * 100)}%`;
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => {
      cancelAnimationFrame(frame);
      void context.close();
    };
  }, [stream]);
  return (
    <span aria-hidden="true" className={styles.level}>
      <span ref={bar} />
    </span>
  );
}

function Row({ children, name, ok }: { children: ReactNode; name: string; ok: boolean }) {
  return (
    <li className={styles.checkRow}>
      <span aria-hidden="true" className={ok ? styles.tickOn : styles.tick}>
        {ok ? <Icon name="check" /> : null}
      </span>
      <div>
        <strong>{name}</strong>
        {children}
      </div>
    </li>
  );
}

function useFullscreen() {
  const [state, setState] = useState({ available: true, inside: false });
  useEffect(() => {
    const update = () =>
      setState({ available: Boolean(document.fullscreenEnabled), inside: Boolean(document.fullscreenElement) });
    update();
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);
  return state;
}

// "Check your set-up" (chunk 2G): between the instructions and the attempt, so
// no time runs. It never stops anyone: the start button is there whatever the
// devices say. `tablet` is a touch computer the server counts as a phone, whose
// attempt is unproctored, so it is asked for nothing.
export function SetupCheck({
  courseId,
  mockId,
  tablet,
  title,
}: {
  courseId: number | null;
  mockId: number;
  tablet: boolean;
  title: string;
}) {
  const { check, opened, stop } = useDevices(!tablet);
  const screen = useFullscreen();
  const video = useRef<HTMLVideoElement>(null);
  const camera = opened?.camera ?? null;
  const microphone = opened?.microphone ?? null;

  useEffect(() => {
    if (video.current) video.current.srcObject = camera;
  }, [camera]);

  const status = (stream: MediaStream | null, error: string | null | undefined, device: "camera" | "microphone") => (
    <p role="status">{stream ? "Working" : error ? deviceHelp(error, device) : "Checking. Allow it if your browser asks."}</p>
  );

  return (
    <ExamFrame
      right={
        <Link className={styles.topBack} href={`/student/mocks/${mockId}${courseId ? `?course=${courseId}` : ""}`}>
          <Icon name="back" />
          Back
        </Link>
      }
      title={title}
    >
      <main className={styles.centre}>
        <section className={styles.card}>
          <h2>Check your set-up</h2>
          {tablet ? (
            <p>You are on a tablet, so this attempt will be recorded as unproctored.</p>
          ) : (
            <>
              <p>This only checks that your camera works. Nothing from it is recorded or saved.</p>
              {opened && !camera ? null : (
                <video aria-label="Your camera" autoPlay className={styles.preview} muted playsInline ref={video} />
              )}
              <ul className={styles.checks}>
                <Row name="Camera" ok={camera !== null}>
                  {status(camera, opened?.cameraError, "camera")}
                </Row>
                <Row name="Microphone" ok={microphone !== null}>
                  {status(microphone, opened?.microphoneError, "microphone")}
                  {microphone ? <Level stream={microphone} /> : null}
                </Row>
                <Row name="Full screen" ok={screen.inside}>
                  <p role="status">
                    {screen.inside
                      ? "On"
                      : screen.available
                        ? "The test opens in full screen when you start."
                        : "This browser has no full screen. You can still start."}
                  </p>
                  {!screen.inside && screen.available ? (
                    <button className="button button--compact button--secondary" onClick={enterFullscreen} type="button">
                      Enter full screen
                    </button>
                  ) : null}
                </Row>
              </ul>
              <p>During the test, leaving full screen and switching tabs are recorded.</p>
              {opened && !(camera && microphone) ? (
                <button className="button button--secondary" onClick={() => void check()} type="button">
                  Try again
                </button>
              ) : null}
            </>
          )}
          <form action={startAttemptAction} className={styles.startForm} onSubmit={stop}>
            <input name="mockId" type="hidden" value={mockId} />
            {courseId ? <input name="courseId" type="hidden" value={courseId} /> : null}
            <TouchFlag />
            <FullscreenOnSubmit />
            <SubmitButton className={styles.startButton} pendingLabel="Starting…">
              {tablet || (camera && microphone)
                ? "Start the test"
                : camera
                  ? "Continue without microphone"
                  : "Continue without camera"}
              <Icon name="arrow" />
            </SubmitButton>
          </form>
        </section>
      </main>
    </ExamFrame>
  );
}
