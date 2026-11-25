import { useEffect, useState } from "react";
import { getAiStatus } from "@/api/ai.api";

// One status read per page load. The answer is the only thing cached; a failed
// read stays "unknown" so a flaky network never hides a working feature.
let cached = null;
let pending = null;

const readAvailability = () => {
  if (cached !== null) return Promise.resolve(cached);
  if (!pending) {
    pending = getAiStatus()
      .then((result) => {
        cached = result?.available === true;
        return cached;
      })
      .catch(() => null)
      .finally(() => {
        pending = null;
      });
  }
  return pending;
};

/** true = available, false = not available, null = not known yet. */
export const useAiAvailability = () => {
  const [available, setAvailable] = useState(cached);

  useEffect(() => {
    let active = true;
    readAvailability().then((value) => {
      if (active) setAvailable(value);
    });
    return () => {
      active = false;
    };
  }, []);

  return available;
};
