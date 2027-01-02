import { forwardToGauzy } from '@/core/services/server/forward-to-gauzy';

/** Proxy mode twin of the platform's `POST /terms/seen`: the notice about new Terms was on the person's screen. */
export async function POST(req: Request) {
	return forwardToGauzy(req, '/terms/seen');
}
