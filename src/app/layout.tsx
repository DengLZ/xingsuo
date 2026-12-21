import type { Metadata, Viewport } from "next";
import "@fontsource-variable/manrope";
import "@fontsource/instrument-serif/400.css";
import "@fontsource/instrument-serif/400-italic.css";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";
import "./workspace.css";
import { ToastProvider } from "@/components/providers";

export const metadata: Metadata = {
  title: "形所 MORPH · 把想法做成能用的应用",
  description: "形所 MORPH 是一个 AI 产品工坊：先拆解需求与澄清必要条件，再确认原型与功能，工程化构建、自检并交付可预览、可批注迭代的真实应用。",
  applicationName: "形所 MORPH",
};

export const viewport: Viewport = {
  themeColor: "#F3F0E8",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
