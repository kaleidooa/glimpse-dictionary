import { useEffect, useState, useSyncExternalStore } from "react";
import {
  builtIn,
  getPair,
  pairId,
  subscribePair,
  type Pair,
} from "../lib/languages";
import { installedPacks, subscribePacks } from "../lib/packs";

/** The language being read and the language of the meanings, kept current. */
export const usePair = () =>
  useSyncExternalStore(subscribePair, getPair, getPair);

/** Whether the dictionary for these two languages is on this device. Null until that is known. */
export function usePackReady(pair: Pair) {
  const id = pairId(pair);
  const included = builtIn(pair);
  const [ready, setReady] = useState<boolean | null>(included ? true : null);
  useEffect(() => {
    if (included) {
      setReady(true);
      return;
    }
    let live = true;
    setReady(null);
    const read = () =>
      void installedPacks()
        .then((packs) => live && setReady(packs.some((p) => p.pair === id)))
        .catch(() => live && setReady(false));
    read();
    const stop = subscribePacks(read);
    return () => {
      live = false;
      stop();
    };
  }, [id, included]);
  return ready;
}
