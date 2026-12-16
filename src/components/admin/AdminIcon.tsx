import * as Icons from "lucide-react";
import type { LucideProps } from "lucide-react";

/** Admin only: renders any lucide icon by name (admins may type any name for a category). */
export function AdminIcon({ name, ...props }: { name?: string | null } & LucideProps) {
  const Cmp = (name && (Icons as unknown as Record<string, React.ComponentType<LucideProps>>)[name]) || Icons.Sparkles;
  return <Cmp {...props} />;
}
