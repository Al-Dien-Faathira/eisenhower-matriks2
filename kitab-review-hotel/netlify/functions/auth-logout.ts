import type { Config } from '@netlify/functions';
import { json } from './_lib/http';
import { clearCookie } from './_lib/session';

export default async (req: Request) => json({ ok: true }, { cookie: clearCookie(req) });

export const config: Config = { path: '/api/logout' };
