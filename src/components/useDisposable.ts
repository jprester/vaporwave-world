import { useEffect, useRef } from "react";

// Dispose `value` when the component unmounts or `value` is replaced, but not
// in React StrictMode's dev-only unmount/remount of the same instance.
//
// Under WebGL a disposed material or texture was quietly re-uploaded on next
// use, so disposing in a plain effect cleanup was harmless. WebGPU destroys
// render targets (reflectors, the shared viewport texture behind refraction)
// for good, and the remounted component would draw with them. So the cleanup
// only schedules the disposal, and a remount with the same value cancels it.
export function useDisposable<T>(value: T, dispose: (value: T) => void) {
  const pending = useRef<{ value: T; timer: ReturnType<typeof setTimeout> } | null>(null);
  const disposeRef = useRef(dispose);
  disposeRef.current = dispose;
  useEffect(() => {
    if (pending.current?.value === value) {
      clearTimeout(pending.current.timer);
      pending.current = null;
    }
    return () => {
      pending.current = { value, timer: setTimeout(() => disposeRef.current(value), 0) };
    };
  }, [value]);
}
