// The demo's safety net. Nothing in the demo should ever call another origin,
// but if a copied screen or a future regression tries to, this blocks it, says
// so loudly in development and answers with the demo's friendly sentence
// instead of failing silently.
import { demoUnsupportedError, unavailableMessage } from "./unavailable.js";

const GUARD_FLAG = "__HCM_DEMO_NETWORK_GUARD__";

const isLocal = (value) => {
  const raw = typeof value === "string" ? value : value?.url ?? "";
  if (!raw) return true;
  try {
    const url = new URL(raw, window.location.href);
    return (
      url.origin === window.location.origin ||
      url.protocol === "data:" ||
      url.protocol === "blob:"
    );
  } catch {
    return false;
  }
};

const announce = (url) => {
  const message = `${unavailableMessage("externalRequest")} Blocked: ${url}`;
  if (import.meta.env.DEV) console.error(`[demo] ${message}`);
  return demoUnsupportedError("externalRequest");
};

export const installDemoNetworkGuard = () => {
  if (typeof window === "undefined" || window[GUARD_FLAG]) return;
  window[GUARD_FLAG] = true;

  const realFetch = window.fetch?.bind(window);
  if (realFetch) {
    window.fetch = (input, init) => {
      if (isLocal(input)) return realFetch(input, init);
      return Promise.reject(announce(typeof input === "string" ? input : input?.url));
    };
  }

  const realOpen = window.XMLHttpRequest?.prototype?.open;
  const realSend = window.XMLHttpRequest?.prototype?.send;
  if (realOpen && realSend) {
    window.XMLHttpRequest.prototype.open = function open(method, url, ...rest) {
      if (!isLocal(url)) {
        this.__demoBlockedUrl = url;
        return undefined;
      }
      this.__demoBlockedUrl = "";
      return realOpen.call(this, method, url, ...rest);
    };

    window.XMLHttpRequest.prototype.send = function send(...args) {
      if (!this.__demoBlockedUrl) return realSend.apply(this, args);
      const blocked = this.__demoBlockedUrl;
      this.__demoBlockedUrl = "";
      announce(blocked);
      // Behave like a failed request so the caller's error path runs.
      window.setTimeout(() => {
        this.dispatchEvent(new Event("error"));
        this.dispatchEvent(new Event("loadend"));
      }, 0);
      return undefined;
    };
  }
};
