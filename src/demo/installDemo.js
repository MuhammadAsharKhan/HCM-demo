// Installs the demo before the first screen asks for data: the seed exists, the
// demo's own HTTP client is in place (it never leaves the page), and the safety
// net is armed for any stray fetch or XHR.
import demoHttp from "./httpClient.js";
import { getDemoDb } from "./store.js";
import { installDemoNetworkGuard } from "./networkGuard.js";
import { absorbDemoCurrencyOption } from "./demoMode.js";

export const installDemoApi = () => {
  // ?currency=AED is read before the first seed, so the first screen already
  // shows the requested currency.
  absorbDemoCurrencyOption();
  getDemoDb();
  installDemoNetworkGuard();
  // A visible marker for the QA harness and for the curious.
  window.__HCM_DEMO__ = true;
  return demoHttp;
};
