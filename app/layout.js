import "./globals.css";

export const metadata = {
  title: "PerformTrack",
  description: "Employee Performance Tracking",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="bg-slate-50 min-h-screen">{children}</body>
    </html>
  );
}
