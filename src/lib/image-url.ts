/**
 * The API returns uploaded images as relative paths
 * (`/images/businesses/…`, `/images/products/…`, `/images/demands/…`, `/images/ads/…`).
 * This is the single place that knows which host serves them.
 */
export const IMAGE_HOST = 'https://api.connectguru.in';

export function resolveImageUrl(path?: string | null): string | undefined {
  if (!path) return undefined;
  if (path.startsWith('http')) return path;
  return `${IMAGE_HOST}${path.startsWith('/') ? '' : '/'}${path}`;
}
