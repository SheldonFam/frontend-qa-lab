import { FlaskConical, ListChecks, type LucideIcon } from "lucide-react";

interface NavigationItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

// The sidebar shows these items in this order.
export const navigationItems: NavigationItem[] = [
  { label: "Test Runs", href: "/test-runs", icon: ListChecks },
  { label: "New Test", href: "/test-configuration", icon: FlaskConical },
];
