import { forwardToGauzy } from '@/core/services/server/forward-to-gauzy';

/** Proxy mode twin of the platform's `GET /terms/pending`: the Terms the signed-in person has still to accept. */
export async function GET(req: Request) {
	return forwardToGauzy(req, '/terms/pending');
}
