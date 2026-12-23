import type { AppMeta } from "../apps/registry";
import { cn } from "../utils/cn";

type Props = {
  app: AppMeta;
  className?: string;
  iconClassName?: string;
};

export default function AppIcon({ app, className, iconClassName }: Props) {
  const Icon = app.icon;
  return (
    <span
      className={cn(
        "flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-linear-to-br text-white shadow-sm",
        app.color,
        className,
      )}
    >
      <Icon className={cn("h-6 w-6", iconClassName)} aria-hidden />
    </span>
  );
}
