
import { SidebarHeader } from "@/components/ui/sidebar";
import { cn } from "@/utils";
import { Link } from "react-router";

interface AppSidebarHeaderProps {
  showContent: boolean;
}

export default function AppSidebarHeader({
  showContent,
}: AppSidebarHeaderProps) {
  return (
    <SidebarHeader className="px-5 pt-5 pb-6">
      <Link
        to="/"
        aria-label="دستیار آموزشی هوشمند"
        className={cn(
          "flex items-center gap-3",
          !showContent ? "justify-center" : "justify-start",
        )}
      >
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-500 text-sm font-bold text-white shadow-sm">
          AI
        </div>

        {showContent && (
          <div className="flex flex-col">
            <span className="text-sm font-bold text-gray-900 dark:text-white">
              دستیار آموزشی
            </span>
            <span className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
              هوشمند مبتنی بر RAG
            </span>
          </div>
        )}
      </Link>
    </SidebarHeader>
  );
}
