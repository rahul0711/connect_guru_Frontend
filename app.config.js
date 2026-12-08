/**
 * Two apps from one codebase. APP_VARIANT picks which one to build:
 *   APP_VARIANT=customer → "Connect Guru"        (com.connectguru.customer) — customers
 *   APP_VARIANT=vendor   → "Connect Guru Vendor" (com.connectguru.vendor)   — shop owners
 * Everything else comes from app.json. The app reads the variant from `extra.appVariant`
 * (src/lib/app-variant.ts). Default: customer.
 *
 * Build one:  npm run android:customer   /   npm run android:vendor
 */
const VARIANTS = {
  customer: {
    name: 'Connect Guru',
    package: 'com.connectguru.customer',
    // The customer app keeps the existing deep-link schemes.
    scheme: ['connectguru', 'connectguruexpo'],
  },
  vendor: {
    name: 'Connect Guru Vendor',
    package: 'com.connectguru.vendor',
    scheme: ['connectguruvendor'],
  },
};

module.exports = ({ config }) => {
  const variant = process.env.APP_VARIANT === 'vendor' ? 'vendor' : 'customer';
  const v = VARIANTS[variant];
  return {
    ...config,
    name: v.name,
    scheme: v.scheme,
    android: { ...config.android, package: v.package },
    ios: { ...config.ios, bundleIdentifier: v.package },
    extra: { ...config.extra, appVariant: variant },
  };
};
