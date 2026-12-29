import type { Metadata, Viewport } from "next";
import "./globals.css";
import { CoachProvider } from "@/hooks/useCoach";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "TOEFL Writing Coach — 2026 TOEFL iBT Practice",
  description:
    "Practice the full 2026 TOEFL iBT exam — Reading, Listening, Writing (Build a Sentence, Email, Academic Discussion), and Speaking — with official-style timing and scored practice reports.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="font-sans">
        <CoachProvider>
          <AppShell>{children}</AppShell>
        </CoachProvider>
      </body>
    </html>
  );
}
