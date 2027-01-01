import Link from "next/link";
import Orbit from "@/components/Orbit";
import { SECTIONS, type PortalItem } from "@/lib/portal";

export default function PortalPage() {
  return (
    <>
      <div className="hero">
        <div>
          <h1>TaikoUniverse</h1>
          <p>ランキングやツールへは、ここから。</p>
        </div>
        <Orbit />
      </div>

      {SECTIONS.map((section) => (
        <section key={section.title}>
          <h2>{section.title}</h2>
          <div className="cards">
            {section.items.map((item) => <PortalCard key={item.title} item={item} />)}
          </div>
        </section>
      ))}
    </>
  );
}

function PortalCard({ item }: { item: PortalItem }) {
  const external = item.href?.startsWith("http") ?? false;
  const body = (
    <>
      <div className="t">
        {item.title}
        {!item.href ? <span className="badge">準備中</span> : external ? <span className="badge">外部サイト</span> : null}
      </div>
      <div className="m">{item.description}</div>
    </>
  );

  if (!item.href) return <div className="card portal soon">{body}</div>;

  if (external) {
    return <a className="card portal" href={item.href} target="_blank" rel="noopener noreferrer">{body}</a>;
  }

  return <Link className="card portal" href={item.href}>{body}</Link>;
}
