export const SITE_URL = 'https://nexora-xi-pied.vercel.app';

export function absoluteUrl(path = '/') {
  return new URL(path, SITE_URL).toString();
}

export const DEFAULT_DESCRIPTION =
  'Create quiz campaigns, challenge your circle, connect with friends and control when results are revealed on Nexora.';
