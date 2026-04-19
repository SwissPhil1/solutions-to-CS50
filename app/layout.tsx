import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "NucRecall · FMH2 Médecine Nucléaire",
  description:
    "Active recall ancré sur Ziessman & O'Malley — Nuclear Medicine: The Requisites (5e éd.)",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>
        <div className="mx-auto max-w-4xl px-6 py-8">{children}</div>
      </body>
    </html>
  );
}
