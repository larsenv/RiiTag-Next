import { createRouter } from 'next-connect';
import { session } from '@/lib/iron-session';

export function nc() {
  return createRouter();
}

export function ncWithSession() {
  return createRouter().use(session);
}
