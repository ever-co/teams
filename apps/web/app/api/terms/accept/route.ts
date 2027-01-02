import { forwardToGauzy } from '@/core/services/server/forward-to-gauzy';

/**
 * Proxy mode twin of the platform's `POST /terms/accept`: the signed-in person accepts the documents they were shown.
 * The platform keeps the browser an acceptance came from, so it is handed on.
 */
export async function POST(req: Request) {
	return forwardToGauzy(req, '/terms/accept', { forwardHeaders: ['user-agent'] });
}
