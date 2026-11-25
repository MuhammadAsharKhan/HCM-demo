export const MEETING_UNAVAILABLE =
  "Video meetings are not available right now.";

let loader = null;

const STUB = class MeetingStub {
  constructor(domain, options) {
    this.domain = domain;
    this.options = options;
    this.listeners = new Map();
    this.node = document.createElement("div");
    this.node.className =
      "flex h-full w-full items-center justify-center bg-ink text-on-primary";
    this.node.textContent = "Meeting preview";
    options.parentNode?.appendChild(this.node);
    window.__jitsiApi = this;
    window.setTimeout(() => this.emit("videoConferenceJoined", {}), 100);
  }

  addListener(event, handler) {
    const list = this.listeners.get(event) || [];
    list.push(handler);
    this.listeners.set(event, list);
    return this;
  }

  emit(event, payload) {
    for (const handler of this.listeners.get(event) || []) handler(payload);
  }

  executeCommand(command) {
    if (command === "hangup") this.emit("videoConferenceLeft", {});
  }

  dispose() {
    this.node.remove();
    if (window.__jitsiApi === this) delete window.__jitsiApi;
  }
};

export const installJitsiStub = () => {
  if (!import.meta.env.DEV || window.__jitsiStub) return;
  window.__jitsiStub = STUB;
};

export const loadMeetingProvider = (appId) => {
  if (import.meta.env.DEV && window.__jitsiStub) {
    return Promise.resolve(window.__jitsiStub);
  }
  if (window.JitsiMeetExternalAPI) {
    return Promise.resolve(window.JitsiMeetExternalAPI);
  }
  if (loader) return loader;

  loader = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    const timeout = window.setTimeout(() => {
      loader = null;
      reject(new Error(MEETING_UNAVAILABLE));
    }, 15000);

    script.src = `https://8x8.vc/${encodeURIComponent(appId)}/external_api.js`;
    script.async = true;
    script.onload = () => {
      window.clearTimeout(timeout);
      if (window.JitsiMeetExternalAPI) resolve(window.JitsiMeetExternalAPI);
      else reject(new Error(MEETING_UNAVAILABLE));
    };
    script.onerror = () => {
      window.clearTimeout(timeout);
      loader = null;
      reject(new Error(MEETING_UNAVAILABLE));
    };
    document.head.appendChild(script);
  });

  return loader;
};
