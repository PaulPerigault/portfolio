import type { APIRoute } from 'astro';
import { textResponse } from '@/lib/http';
import { llmsIndex } from '@/lib/llms';
import { getSiteData } from '@/services/site-data';

export const GET: APIRoute = async () => {
  const { portfolio } = await getSiteData('en');
  return textResponse(llmsIndex(portfolio.certifications.items));
};
