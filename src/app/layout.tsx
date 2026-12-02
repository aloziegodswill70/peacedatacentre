import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "PeaceDataCenter | Organization Management Platform",
    template: "%s | PeaceDataCenter",
  },
  description:
    "A secure, multi-organization platform for managing client records, digital forms, documents, and support services.",
  applicationName: "PeaceDataCenter",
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
