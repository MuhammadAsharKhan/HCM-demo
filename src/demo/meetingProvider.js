// Demo build only: the real meeting room loads an external provider script from
// 8x8.vc. The demo has no server and must not call another host, so this stub
// answers with the same friendly sentence and never injects a script tag.
// vite.config.js aliases `@/lib/meetingProvider` here.
import { demoUnsupportedError, unavailableMessage } from "./unavailable.js";

export const MEETING_UNAVAILABLE = unavailableMessage("meetingJoin");

export const installJitsiStub = () => {};

export const loadMeetingProvider = () =>
  Promise.reject(demoUnsupportedError("meetingJoin"));
