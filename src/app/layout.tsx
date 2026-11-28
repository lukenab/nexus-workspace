import type { Metadata, Viewport } from "next";
import type { CSSProperties } from "react";
import { Be_Vietnam_Pro } from "next/font/google";
import { AppStateSync } from "@/components/providers/app-state-sync";
import { QueryProvider } from "@/components/providers/query-provider";
import { VisitAnalytics } from "@/components/providers/visit-analytics";
import { analyticsEnabled } from "@/lib/analytics";
import { authConfigured } from "@/lib/auth-gate";
import { BOOT_SCRIPT } from "@/lib/boot-script";
import { databaseConfigured } from "@/db/client";
import { gmailConfigured } from "@/lib/gmail/env";
import { motionCssVars } from "@/lib/motion";
import { spotifyConfigured } from "@/lib/spotify/server";
import "./globals.css";

const beVietnamPro = Be_Vietnam_Pro({
  variable: "--font-sans",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Nexus", template: "%s · Nexus" },
  description: "Nexus: quản lý lịch trình cá nhân, nhắc việc, thói quen và góc thư giãn.",
  applicationName: "Nexus",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#cfe0dc" },
    { media: "(prefers-color-scheme: dark)", color: "#0e1a30" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="vi"
      data-theme="light"
      data-sidebar="expanded"
      data-spotify={spotifyConfigured() ? "on" : "preview"}
      data-auth={authConfigured(process.env) ? "on" : "off"}
      data-gmail={gmailConfigured() ? "on" : "preview"}
      data-db={databaseConfigured() ? "on" : "off"}
      // Durations of the sign-in transition, from lib/motion.ts (one place to tune them).
      style={motionCssVars() as CSSProperties}
      className={beVietnamPro.variable}
      suppressHydrationWarning
    >
      <head>
        {/* Applies persisted theme/sidebar before first paint (no theme flash). */}
        <script dangerouslySetInnerHTML={{ __html: BOOT_SCRIPT }} />
      </head>
      <body>
        <QueryProvider>
          <AppStateSync />
          {children}
        </QueryProvider>
        {analyticsEnabled() && <VisitAnalytics />}
      </body>
    </html>
  );
}
