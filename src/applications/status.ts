export const STATUSES = ['saved', 'prepared', 'applied', 'interview', 'offer', 'accepted', 'declined', 'rejected', 'no_response'] as const;
export type Status = (typeof STATUSES)[number];
export const EVENT_TYPES = ['status_changed', 'interview', 'note', 'follow_up'] as const;

/** The board. Rejected comes first: it is what a card dropped on "discarded" most often means. */
export const COLUMNS = [
    { key: 'to_apply', statuses: ['saved', 'prepared'] },
    { key: 'applied', statuses: ['applied'] },
    { key: 'interview', statuses: ['interview'] },
    { key: 'offer', statuses: ['offer', 'accepted'] },
    { key: 'discarded', statuses: ['rejected', 'declined', 'no_response'] },
];

export const pastApplying = (status: string) => !['saved', 'prepared', 'applied'].includes(status);
