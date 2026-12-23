import { site } from '../data/site';

/** A mailto link to the site's address, with the subject and body filled in. */
export function mailto(subject: string, body = ''): string {
  const query = [`subject=${encodeURIComponent(subject)}`];
  if (body) query.push(`body=${encodeURIComponent(body.replace(/\n/g, '\r\n'))}`);
  return `mailto:${site.email}?${query.join('&')}`;
}
