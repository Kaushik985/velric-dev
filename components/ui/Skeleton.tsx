import { cn } from "@/lib/utils";

function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "shimmer-effect rounded-md bg-gradient-to-r from-transparent via-white/5 to-transparent",
        className
      )}
      {...props}
    />
  );
}

export { Skeleton };

