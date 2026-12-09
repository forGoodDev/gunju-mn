import type { Metadata } from "next";
import "@fontsource-variable/onest";
import "./globals.css";
import { STORE } from "@/lib/store";

export const metadata: Metadata = {
  title: `${STORE.name} — ${STORE.tagline}`,
  description:
    "Солонгос гоо сайхны албан ёсны Gunju онлайн дэлгүүр. 282+ бүтээгдэхүүн, 11 салбар, 24–72 цагийн хүргэлт, QPay төлбөр.",
  openGraph: {
    title: STORE.name,
    description: STORE.tagline,
    images: [STORE.logo],
  },
};

const themeInitScript = `
(function() {
  try {
    var saved = localStorage.getItem("gunju-theme");
    var theme = saved === "day" || saved === "night"
      ? saved
      : (new Date().getHours() >= 6 && new Date().getHours() < 19 ? "day" : "night");
    document.documentElement.setAttribute("data-theme", theme);
  } catch (e) {
    document.documentElement.setAttribute("data-theme", "day");
  }
})();
`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="mn" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
