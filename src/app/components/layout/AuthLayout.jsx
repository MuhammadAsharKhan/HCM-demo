import { Outlet } from "react-router-dom";
import AuthBrandPanel from "@/components/auth/AuthBrandPanel";
import DemoBanner from "@/demo/components/DemoBanner.jsx";
import LanguageSwitcher from "@/components/layout/LanguageSwitcher";
import ThemeToggle from "@/components/ui/ThemeToggle";
import Footer from "./Footer";

/**
 * Split screen from 1024px up: 56% brand panel, 44% form on mist.
 * Below that the panel becomes a 200px banner and the form sheet overlaps it
 * by 40px.
 */
const controls = (
  <>
    <LanguageSwitcher compact />
    <ThemeToggle className="border border-line-strong bg-surface/90 backdrop-blur" />
  </>
);

export default function AuthLayout() {
  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-clip bg-mist">
      <DemoBanner />

      <div className="relative flex min-h-0 flex-1 lg:grid lg:grid-cols-[56fr_44fr]">
        {/* The desktop panel has room for these over its corner. On a phone
            the banner puts them in its own top row instead, so they cannot sit
            on the brand lockup or the headline at narrow widths. */}
        <div className="absolute end-4 top-4 z-40 hidden items-center gap-2 lg:end-6 lg:top-6 lg:flex">
          {controls}
        </div>

        <div className="hidden lg:block">
          <AuthBrandPanel variant="panel" />
        </div>

        <div className="flex min-h-0 flex-1 flex-col">
          <div className="lg:hidden [@media(max-height:500px)]:hidden">
            <AuthBrandPanel variant="banner" controls={controls} />
          </div>

          <main className="relative z-10 -mt-8 flex flex-1 items-start justify-center px-4 pb-6 [@media(max-height:500px)]:mt-0 sm:-mt-10 sm:px-6 lg:mt-0 lg:items-center lg:px-10 lg:py-12">
            <div className="w-full max-w-[420px] rounded-t-card border border-line bg-surface px-5 pb-8 pt-5 sm:px-8 sm:pt-6 lg:rounded-card lg:p-8">
              <Outlet />
            </div>
          </main>

          <Footer />
        </div>
      </div>
    </div>
  );
}
