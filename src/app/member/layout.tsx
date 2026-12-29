import React from "react";
import { AppShell } from "@/components/AppShell";

export default function MemberLayout({ children }: { children: React.ReactNode }) {
  return <AppShell role="MEMBER">{children}</AppShell>;
}
