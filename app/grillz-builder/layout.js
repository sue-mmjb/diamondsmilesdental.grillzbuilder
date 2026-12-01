import catalog from '@/data/catalog';
import { BuilderProvider } from '@/components/BuilderContext';

export const metadata = {
  title: `Grillz Builder · ${catalog.brand.name}`,
};

export default function BuilderLayout({ children }) {
  const { brand } = catalog;
  return (
    <BuilderProvider>
      <header className="site-header">
        <div className="site-header__inner">
          <a className="brand" href={brand.homeUrl}>
            {brand.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={brand.logoUrl} alt={brand.name} width="111" height="38" />
            ) : (
              <span className="brand__text">{brand.shortName}</span>
            )}
          </a>
          <span className="site-header__tag">Grillz builder</span>
        </div>
      </header>
      {catalog.showPlaceholderBanner && (
        <div className="placeholder-banner" role="note">
          Test version: prices, metals, artists and designs are samples.
        </div>
      )}
      <main className="shell">{children}</main>
    </BuilderProvider>
  );
}
