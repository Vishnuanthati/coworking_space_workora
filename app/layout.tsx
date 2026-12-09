import type { Metadata } from "next";
import "./globals.css";
import { ThemeProvider } from "../components/ThemeProvider";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import ChatAssistant from "../components/ai/ChatAssistant";
import { MotionProvider } from "../components/motion/MotionPrimitives";

export const metadata: Metadata = {
  title: "Coworking IQ — Find your space. Do your best work.",
  description:
    "Find the most suitable coworking spaces based on real-world factors like WiFi quality, budget, commute traffic, noise levels, and metro distance.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className="h-full antialiased"
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <ThemeProvider>
          <MotionProvider>
            <a href="#main-content" className="skip-link">Skip to content</a>
            <Navbar />
            <main id="main-content" className="flex-1 w-full mx-auto max-w-7xl px-5 sm:px-8 lg:px-10 py-7">
              {children}
            </main>
            <Footer />
            <ChatAssistant />
          </MotionProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
