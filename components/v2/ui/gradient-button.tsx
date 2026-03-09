import { ComponentPropsWithoutRef, FC, ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface GradientButtonProps
  extends ComponentPropsWithoutRef<"button"> {
  children: ReactNode;
  variant?: "default" | "outline";
}

export const GradientButton: FC<GradientButtonProps> = ({
  children,
  className,
  variant = "default",
  ...props
}) => {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm font-medium",
        "ring-offset-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-950 focus-visible:ring-offset-2",
        "disabled:pointer-events-none disabled:opacity-50",
        "[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
        "dark:ring-offset-zinc-950 dark:focus-visible:ring-zinc-300",
        "cursor-pointer",
        "py-2 group relative h-12 overflow-hidden rounded-lg px-4 transition-all duration-500",
        className
      )}
      {...props}
    >
      
      <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-[#9333EA] via-[#C084FC] to-[#9333EA]"></div>
      
      
      <div className="absolute inset-0 rounded-lg bg-gradient-to-br from-[#A855F7] via-[#9333EA] to-[#6A0DAD]"></div>

      
      <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-transparent via-white/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>


      <div className="relative flex items-center justify-center gap-2 z-10 text-white font-light text-lg tracking-tighter">
        {children}
      </div>
    </button>
  );
};

