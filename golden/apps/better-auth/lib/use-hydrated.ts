import { useSyncExternalStore } from "react";

const subscribe = () => () => undefined;

/**
 * False on the server and in the browser until React has taken over the
 * page. Use it to keep a form disabled until its handlers are attached:
 * a form submitted earlier would reload the page and lose what was typed.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
