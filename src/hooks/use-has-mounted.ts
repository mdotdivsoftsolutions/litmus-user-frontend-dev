import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * False during the server render and the hydration render, true afterwards.
 * Use it to keep auth/cart-dependent UI in its loading state until hydration is done,
 * so the first client render matches the server HTML (no hydration mismatch).
 */
export function useHasMounted() {
  return useSyncExternalStore(subscribe, () => true, () => false);
}
