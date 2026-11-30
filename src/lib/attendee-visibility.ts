/**
 * Who sees the list „Wer kommt?“ – names and days only (docs/konzept.md 4.9). Organizers always.
 * - off: nobody else; the public page only shows the number
 * - participants: everybody who answered (dabei, klärt noch, abgesagt)
 * - public: everybody with the link
 */
export const ATTENDEE_VISIBILITIES = ['off', 'participants', 'public'] as const;
export type AttendeeVisibility = (typeof ATTENDEE_VISIBILITIES)[number];

export const isAttendeeVisibility = (v: unknown): v is AttendeeVisibility =>
	ATTENDEE_VISIBILITIES.includes(v as AttendeeVisibility);

/** Showing the list to more people than before (after people answered under other terms). */
export const widensAttendees = (from: AttendeeVisibility, to: AttendeeVisibility) =>
	ATTENDEE_VISIBILITIES.indexOf(to) > ATTENDEE_VISIBILITIES.indexOf(from);
