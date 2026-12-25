import {forwardRef, type AnchorHTMLAttributes} from 'react';
import {Link as RouterLink} from 'react-router';

type Props = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & {
  href: string | {pathname?: string; query?: Record<string, string | number>};
  prefetch?: boolean; replace?: boolean; scroll?: boolean;
};
export default forwardRef<HTMLAnchorElement, Props>(function Link(
  {href, prefetch: _prefetch, replace, scroll, children, ...props}, ref,
) {
  const target = typeof href === 'string' ? href : `${href.pathname ?? ''}${href.query ? '?' + new URLSearchParams(Object.entries(href.query).map(([k,v])=>[k,String(v)])) : ''}`;
  if (/^(https?:|mailto:|tel:|#)/.test(target) || props.download) {
    return <a ref={ref} href={target} {...props}>{children}</a>;
  }
  return <RouterLink ref={ref} to={target} replace={replace} preventScrollReset={scroll === false} {...props}>{children}</RouterLink>;
});
