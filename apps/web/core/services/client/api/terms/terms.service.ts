import { GAUZY_API_BASE_SERVER_URL } from '@/core/constants/config/constants';
import {
	ITermsClaim,
	ITermsNoticeDates,
	ITermsToAccept,
	TEAMS_TERMS_PRODUCT,
	announcedTermsOf,
	termsNoticeDatesOf
} from '@/core/lib/terms/terms-update';
import { APIService } from '@/core/services/client/api.service';

/** A Gauzy API without these routes, or one whose notice is off, answers so: nothing is wrong, nothing is shown. */
const NOTHING_TO_SHOW = [400, 403, 404];

/** Client of the Gauzy API's record of who saw and who accepted which version of the Terms. Both transports. */
class TermsService extends APIService {
	/**
	 * The announced version of this product's Terms while the signed-in person has not accepted it. `null` when there is
	 * nothing to accept and whenever the API cannot say: a notice is never worth an error on a page.
	 */
	pending = async (version: string, locale: string, signal?: AbortSignal): Promise<ITermsToAccept | null> => {
		try {
			const response = await this.get<unknown>('/terms/pending', {
				params: { product: TEAMS_TERMS_PRODUCT, locale },
				quietStatuses: NOTHING_TO_SHOW,
				signal
			});
			return announcedTermsOf(response.data, version);
		} catch {
			return null;
		}
	};

	/** The notice is on the screen: the API keeps the first time and answers it. */
	markSeen = async ({ documentId, version }: ITermsClaim): Promise<ITermsNoticeDates> => {
		const response = await this.post<unknown>(
			'/terms/seen',
			{ documentId, version },
			{ quietStatuses: NOTHING_TO_SHOW },
			false
		);
		return termsNoticeDatesOf(response.data);
	};

	/** Accepts exactly the document the person was shown. Who accepts, and when, is the API's to know. */
	accept = async ({ documentId, version, sha256, locale }: ITermsClaim): Promise<void> => {
		await this.post('/terms/accept', { terms: [{ documentId, version, sha256, locale }] }, undefined, false);
	};
}

export const termsService = new TermsService(GAUZY_API_BASE_SERVER_URL.value);
