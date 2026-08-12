import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "消失的水路｜全球淡水生命如何失去迁徙通道",
  description: "从鱼类到候鸟，追踪河流阻隔、湿地变化与全球淡水生命的迁徙危机。",
  icons: { icon: "/favicon.svg" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="zh-CN"><body>{children}</body></html>;
}
