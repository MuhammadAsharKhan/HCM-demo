import Logo from "@/components/brand/Logo";
import { cn } from "@/lib/cn";
import BarsLoader from "../brand/BarsLoader";

export default function PageLoading({ label = "Loading", className }) {
  return (
    <div
      role="status"
      className={cn(
        "flex flex-col items-center justify-center gap-4 py-16",
        className
      )}
    >
      <Logo variant="mark" size={30} decorative />
      <BarsLoader size={30} />
      <span className="sr-only">{label}</span>
    </div>
  );
}
