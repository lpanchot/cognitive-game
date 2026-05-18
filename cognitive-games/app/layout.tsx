import "./globals.css";
import type { Metadata } from "next";
import { Nav } from "@/components/Nav";

export const metadata: Metadata = {
  title: "Cognitive Games You Can Play When Bored",
  description:
    "Test your reflexes, focus, and visual processing with quick browser games. Play free, or compete for the monthly pot.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col">
        <Nav />
        <main className="flex-1">{children}</main>
        <footer className="border-t border-ink-200 bg-white">
          <div className="mx-auto max-w-6xl px-6 py-8 text-sm text-ink-500 flex flex-col md:flex-row gap-3 md:justify-between">
            <span>© {new Date().getFullYear()} Cognitive Games. Play smart.</span>
            <span>
              Need help?{" "}
              <a className="underline hover:text-ink-700" href="mailto:support@example.com">
                support@example.com
              </a>
            </span>
          </div>
        </footer>
      </body>
    </html>
  );
}
