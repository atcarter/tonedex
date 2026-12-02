import { useEffect, useRef, type RefObject } from "react";
import type { Neighbor } from "./useNeighbors";

// A sideways swipe on touch screens; the surface needs `touch-action: pan-y
// pinch-zoom`, so vertical scrolling, pull-to-refresh and zoom stay native.
// Touch Events, because iOS cancels the pointer once its pan moves at all vertically.

// The browser's back and forward swipes start at the screen edges
export const EDGE_GUARD = 32;
const SLOP = 10;
const AXIS_RATIO = 1.5;
const COMMIT_FRACTION = 0.3;
const COMMIT_MAX = 140;
const FLICK_DISTANCE = 40;
const FLICK_VELOCITY = 0.3; // px per ms
const VELOCITY_WINDOW_MS = 100;
const RUBBER_BAND = 0.25;
const SETTLE_MS = 160;

export type Axis = "pending" | "horizontal" | "vertical";

export function decideAxis(dx: number, dy: number): Axis {
  if (Math.hypot(dx, dy) < SLOP) return "pending";
  return Math.abs(dx) > Math.abs(dy) * AXIS_RATIO ? "horizontal" : "vertical";
}

export function decideSwipe(
  dx: number,
  velocity: number,
  width: number,
): Neighbor | null {
  const distance = Math.abs(dx);
  const far = distance >= Math.min(COMMIT_MAX, width * COMMIT_FRACTION);
  const flick =
    distance >= FLICK_DISTANCE &&
    Math.abs(velocity) >= FLICK_VELOCITY &&
    Math.sign(velocity) === Math.sign(dx);
  if (!far && !flick) return null;
  // Content follows the finger, so a drag left shows what comes after
  return dx < 0 ? "next" : "previous";
}

// A touch inside something that scrolls sideways belongs to it
export function startsInHorizontalScroller(target: Element, surface: Element) {
  for (
    let el: Element | null = target;
    el && el !== surface;
    el = el.parentElement
  ) {
    if (el.scrollWidth <= el.clientWidth + 1) continue;
    const { overflowX } = getComputedStyle(el);
    if (overflowX === "auto" || overflowX === "scroll") return true;
  }
  return false;
}

const IGNORED =
  "[data-swipe-ignore], input, textarea, select, [contenteditable]";

export const prefersReducedMotion = () =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

interface TouchHandlers {
  move: (touch: Touch, e: TouchEvent) => void;
  up: (touch: Touch, e: TouchEvent) => void;
  cancel: () => void;
}

// On the touch's target, which gets all its events even if React detaches it
function followTouch(target: EventTarget, id: number, on: TouchHandlers) {
  const only =
    (handler: (touch: Touch, e: TouchEvent) => void) => (e: Event) => {
      const ev = e as TouchEvent;
      const touch = Array.from(ev.changedTouches).find(
        (t) => t.identifier === id,
      );
      if (touch) handler(touch, ev);
    };
  const move = only(on.move);
  const up = only(on.up);
  const cancel = only(on.cancel);
  target.addEventListener("touchmove", move, { passive: false });
  target.addEventListener("touchend", up);
  target.addEventListener("touchcancel", cancel);
  return () => {
    target.removeEventListener("touchmove", move);
    target.removeEventListener("touchend", up);
    target.removeEventListener("touchcancel", cancel);
  };
}

const noop = () => {};

interface Options {
  enabled: boolean;
  canGo: (to: Neighbor) => boolean;
  onGo: (to: Neighbor) => void;
}

// surface comes from a callback ref: it mounts after the page's loading branch
export function useSwipeNavigation(
  surface: HTMLElement | null,
  content: RefObject<HTMLElement | null>,
  options: Options,
) {
  const latest = useRef(options);
  useEffect(() => {
    latest.current = options;
  });

  useEffect(() => {
    const el = surface;
    if (!el) return;
    let stop: (() => void) | null = null;

    // Touch only: a mouse drag selects text
    const down = (e: TouchEvent) => {
      if (!latest.current.enabled) return;
      if (e.touches.length > 1) return;
      const touch = e.changedTouches[0];
      if (
        touch.clientX < EDGE_GUARD ||
        touch.clientX > window.innerWidth - EDGE_GUARD
      )
        return;
      // Zoomed in, a one-finger pan moves the zoomed page
      if ((window.visualViewport?.scale ?? 1) > 1.01) return;
      const target = e.target as Element;
      if (target.closest(IGNORED)) return;
      if (startsInHorizontalScroller(target, el)) return;
      stop?.();

      const reduced = prefersReducedMotion();
      const s = {
        x0: touch.clientX,
        y0: touch.clientY,
        axis: "pending" as Axis,
        dx: 0,
        samples: [{ x: touch.clientX, t: e.timeStamp }],
      };
      const place = (x: number, settle: boolean) => {
        const c = content.current;
        if (!c || reduced) return;
        c.style.transition = settle ? `transform ${SETTLE_MS}ms ease-out` : "";
        c.style.transform = x ? `translate3d(${x}px, 0, 0)` : "";
      };

      const move = (t: Touch, ev: TouchEvent) => {
        const dx = t.clientX - s.x0;
        const dy = t.clientY - s.y0;
        if (s.axis === "pending") {
          s.axis = decideAxis(dx, dy);
          if (s.axis === "vertical") return end(null);
          if (s.axis === "pending") return;
        }
        // Sideways is ours: keep the browser from starting its own pan
        if (ev.cancelable) ev.preventDefault();
        s.dx = dx;
        s.samples.push({ x: t.clientX, t: ev.timeStamp });
        while (
          s.samples.length > 2 &&
          ev.timeStamp - s.samples[0].t > VELOCITY_WINDOW_MS
        )
          s.samples.shift();
        const to: Neighbor = dx < 0 ? "next" : "previous";
        // At an end the content lags the finger, then springs back
        place(latest.current.canGo(to) ? dx : dx * RUBBER_BAND, false);
      };
      const up = () => {
        const first = s.samples[0];
        const last = s.samples[s.samples.length - 1];
        const velocity =
          last.t > first.t ? (last.x - first.x) / (last.t - first.t) : 0;
        const to =
          s.axis === "horizontal"
            ? decideSwipe(s.dx, velocity, el.clientWidth)
            : null;
        end(to && latest.current.canGo(to) ? to : null);
      };
      // A second finger makes it a pinch
      const second = (ev: TouchEvent) => ev.touches.length > 1 && end(null);
      const capture = { capture: true, passive: true };

      const end = (to: Neighbor | null) => {
        unfollow();
        window.removeEventListener("touchstart", second, capture);
        if (stop === cancel) stop = null;
        // A committed move hands over to the page's enter animation
        if (s.axis === "horizontal") place(0, !to);
        if (to) latest.current.onGo(to);
      };
      // The system took the touch
      const cancel = () => end(null);
      const unfollow = followTouch(target, touch.identifier, {
        move,
        up,
        cancel,
      });
      window.addEventListener("touchstart", second, capture);
      stop = cancel;
    };

    el.addEventListener("touchstart", down, { passive: true });
    // iOS lets a touchmove stop its pan only where a non-passive listener was registered before the touch
    el.addEventListener("touchmove", noop, { passive: false });
    return () => {
      el.removeEventListener("touchstart", down);
      el.removeEventListener("touchmove", noop);
      stop?.();
    };
  }, [surface, content]);
}
