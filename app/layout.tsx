import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SURGE Lens — AI Token Launch Intelligence",
  description: "Autonomous AI agent that monitors new token launches and delivers instant investment intelligence. Powered by OpenClaw and ASI-1.",
  icons: { icon: "/icon.svg" },
  openGraph: {
    title: "SURGE Lens — AI Token Launch Intelligence",
    description: "Instant AI-powered investment briefs for every new token launch.",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" style={{ colorScheme: "light" }}>
      <body style={{ background: "#f8f7f4", color: "#0c0b0a" }}>
        {children}
      </body>
    </html>
  );
}
