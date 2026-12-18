import type { Metadata } from "next";
import Link from "next/link";
import { brand } from "@/brand/brand";

export const metadata: Metadata = { title: `${brand.t.privacy.title} · ${brand.name}` };

export default function PrivacyPage() {
  const p = brand.t.privacy;
  return (
    <main className="page privacy">
      <h1>{p.title}</h1>
      <p>{p.intro}</p>
      {p.sections.map((s) => (
        <section key={s.heading}>
          <h2>{s.heading}</h2>
          <ul>
            {s.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ))}
      <section>
        <h2>{p.operatorHeading}</h2>
        <p data-testid="privacy-operator">{p.operatorPlaceholder}</p>
      </section>
      <p>
        <Link href="/">{brand.t.privacyBack}</Link>
      </p>
    </main>
  );
}
