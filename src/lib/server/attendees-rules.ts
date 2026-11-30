/** Who may see „Wer kommt?“ (docs/konzept.md 4.9) – no database access, unit-tested. */
import type { AttendeeVisibility } from '../attendee-visibility.js';

/** Organizers always; otherwise as the event says – „participants“ means: answered somehow. */
export function canSeeAttendees(
	visibility: AttendeeVisibility,
	who: { organizer: boolean; answered: boolean }
): boolean {
	if (who.organizer) return true;
	if (visibility === 'public') return true;
	return visibility === 'participants' && who.answered;
}
