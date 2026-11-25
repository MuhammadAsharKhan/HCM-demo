import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "./app/index.css";
import App from "./app/App";
import { AuthProvider } from "./app/context/AuthContext";
import { I18nProvider } from "./app/i18n/I18nProvider";
import { SetupProvider } from "./app/context/SetupContext";
import { ThemeProvider } from "./app/theme/ThemeProvider";
import { installPreloadReload } from "./app/lib/preloadReload";
import { installDemoApi } from "./demo/installDemo.js";

installPreloadReload();

// The mock has to answer before the first screen asks for data: it is installed
// on the generated API client (src/app/api/http.js) synchronously, then the app
// renders. No server, no environment variable, no request leaves the page.
installDemoApi();

const app = (
  <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
    <ThemeProvider>
      <AuthProvider>
        <I18nProvider>
          <SetupProvider>
            <App />
          </SetupProvider>
        </I18nProvider>
      </AuthProvider>
    </ThemeProvider>
  </BrowserRouter>
);

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>{app}</React.StrictMode>
);
