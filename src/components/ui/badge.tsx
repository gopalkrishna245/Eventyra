import { cva } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badge = cva("inline-flex items-center rounded-full border border-primary/25 bg-primary/5 px-3 py-1 text-xs font-semibold text-primary");

export function Badge({ className, ...props }: React.ComponentProps<"span">) {
  return <span className={cn(badge(), className)} {...props} />;
}
