import { NextResponse } from 'next/server';
import { clearSpotifyCookies } from '@/lib/spotify-oauth';

export async function POST() {
  const res = NextResponse.json({ ok: true, connected: false });
  clearSpotifyCookies(res);
  return res;
}
