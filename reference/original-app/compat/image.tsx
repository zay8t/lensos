import {forwardRef, type ImgHTMLAttributes} from 'react';

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> & {
  src: string | {src: string; width?: number; height?: number};
  fill?: boolean; priority?: boolean; quality?: number; unoptimized?: boolean;
  placeholder?: string; blurDataURL?: string;
};

const SHOPIFY_WIDTHS = [360, 540, 720, 960, 1280, 1600];

/** Shopify CDN images accept a `width` query parameter; everything else is left untouched. */
export function shopifyImageWidth(url: string, width: number): string {
  if (!url || !/^https:\/\/cdn\.shopify\.com\//.test(url)) return url;
  try {
    const parsed = new URL(url);
    parsed.searchParams.set('width', String(width));
    return parsed.toString();
  } catch {
    return url;
  }
}

export function shopifySrcSet(url: string): string | undefined {
  if (!url || !/^https:\/\/cdn\.shopify\.com\//.test(url)) return undefined;
  return SHOPIFY_WIDTHS.map((width) => `${shopifyImageWidth(url, width)} ${width}w`).join(', ');
}

export default forwardRef<HTMLImageElement, Props>(function Image(
  {src, fill, priority, quality: _quality, unoptimized, placeholder: _placeholder, blurDataURL: _blur, style, alt = '', srcSet, sizes, ...props}, ref,
) {
  const url = typeof src === 'string' ? src : src.src;
  const responsive = unoptimized ? undefined : srcSet ?? shopifySrcSet(url);
  return <img ref={ref} src={responsive ? shopifyImageWidth(url, 960) : url} srcSet={responsive} sizes={responsive ? sizes ?? '100vw' : sizes} alt={alt}
    loading={priority ? 'eager' : (props.loading ?? 'lazy')}
    fetchPriority={priority ? 'high' : undefined} decoding="async" {...props}
    style={fill ? {position: 'absolute', inset: 0, width: '100%', height: '100%', ...style} : style} />;
});
