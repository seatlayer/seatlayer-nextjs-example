import Link from "next/link";
import { Icon, Mark } from "@/components/Icon";
import { chartsUrl, demosUrl, hostedDemosUrl, signInUrl, signUpUrl, siteLinks } from "@/lib/site";

const links = siteLinks.map(([label, href]) => (
  <a key={href} href={href}>
    {label}
  </a>
));

/**
 * The website's header over the demos bar. Hosted and Charts & 3D live on
 * seatlayer.io, SDK is this app. ?embed=1 hides both (see app/layout.tsx).
 */
export function DemoHeader() {
  return (
    <header className="dh">
      <div className="wrap dh-in">
        <a className="dh-logo" href="https://seatlayer.io/">
          <Mark />
          SeatLayer
        </a>
        <nav className="dh-site" aria-label="Main">
          {links}
        </nav>
        <div className="dh-right">
          <a className="dh-text" href={signInUrl}>
            Sign in
          </a>
          <a className="btn btn-amber btn-sm" href={signUpUrl}>
            Start free
          </a>
          <details className="dh-menu">
            <summary aria-label="Menu">
              <Icon name="menu" />
            </summary>
            <nav aria-label="Main">
              {links}
              <a href={signInUrl}>Sign in</a>
            </nav>
          </details>
        </div>
      </div>
      <div className="dh-bar">
        <nav className="wrap dh-links" aria-label="Demo sections">
          <b>Demos</b>
          <a href={demosUrl}>Overview</a>
          <a href={hostedDemosUrl}>Hosted</a>
          <Link href="/" aria-current="page">
            SDK
          </Link>
          <a href={chartsUrl}>
            Charts &amp; 3D <Icon name="ext" className="ico-ext" />
          </a>
        </nav>
      </div>
    </header>
  );
}
