import { cn } from "@/utils";

interface ComponentCardProps {
  title: string;
  children: React.ReactNode;
  className?: string;
  description?: string;
  desc?: string;
  borderClassName?: string;
  cardClassName?: string;
  headerClassName?: string;
  titleClassName?: string;
  bodyBorderClassName?: string;
}

export function ComponentCard({
  title,
  children,
  className = "",
  description = "",
  desc = "",
  borderClassName = "",
  cardClassName = "",
  headerClassName = "",
  titleClassName = "",
  bodyBorderClassName = "",
}: ComponentCardProps) {
  const descText = description || desc;

  return (
    <div
      className={cn(
        "rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3",
        borderClassName,
        cardClassName,
      )}
    >
      {/* Card Header */}
      <div className={cn("px-6 py-5", headerClassName)}>
        <h3
          className={cn(
            "text-base font-medium text-brand-500 dark:text-brand-400",
            titleClassName,
          )}
        >
          {title}
        </h3>

        {descText && (
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {descText}
          </p>
        )}
      </div>

      {/* Card Body */}
      <div
        className={cn(
          "space-y-6 border-t border-gray-100 p-4 sm:p-6 dark:border-gray-800",
          bodyBorderClassName,
          className,
        )}
      >
        {children}
      </div>
    </div>
  );
}

export default ComponentCard;
