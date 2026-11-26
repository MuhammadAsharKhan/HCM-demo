// The demo's only HTTP client. It has the small axios surface the API modules
// use (get/post/put/patch/delete/request plus a response with data, status and
// headers), but every call goes straight to the in-browser mock adapter. No
// fetch, no XHR, no base URL and no axios, so there is no code path that can
// leave the page.
import { demoAdapter } from "./mockApi.js";

const settings = (config = {}) => ({
  params: config.params,
  responseType: config.responseType,
  headers: config.headers,
});

const demoHttp = {
  defaults: {},
  request: (config) => demoAdapter({ ...config }),
  get: (url, config) => demoAdapter({ method: "get", url, ...settings(config) }),
  delete: (url, config) =>
    demoAdapter({ method: "delete", url, ...settings(config) }),
  post: (url, data, config) =>
    demoAdapter({ method: "post", url, data, ...settings(config) }),
  put: (url, data, config) =>
    demoAdapter({ method: "put", url, data, ...settings(config) }),
  patch: (url, data, config) =>
    demoAdapter({ method: "patch", url, data, ...settings(config) }),
};

export default demoHttp;
