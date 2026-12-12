import * as Icons from "lucide-react";
import type { LucideProps } from "lucide-react";

/** Renders a lucide icon by name (names are stored in the DB for categories/formats). */
export function DynamicIcon({ name, ...props }: { name?: string | null } & LucideProps) {
  const Cmp = (name && (Icons as unknown as Record<string, React.ComponentType<LucideProps>>)[name]) || Icons.Sparkles;
  return <Cmp {...props} />;
}
