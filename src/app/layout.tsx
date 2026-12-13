import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "AmadiCarePoint | Organization Management Platform",
    template: "%s | AmadiCarePoint",
  },
  description:
    "A secure, multi-organization platform for managing client records, digital forms, documents, and support services.",
  applicationName: "AmadiCarePoint",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
