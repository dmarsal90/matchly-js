import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
    addRecent,
    forgetPending,
    readPending,
    rememberPending,
} from './guestSearches';

describe('guest searches', () => {
    beforeEach(() => localStorage.clear());

    it('keeps the newest five, without blanks or repeats', () => {
        expect(addRecent(['Vue'], '  ')).toEqual(['Vue']);
        expect(addRecent(['React', 'vue'], ' Vue ')).toEqual(['Vue', 'React']);
        expect(addRecent(['a', 'b', 'c', 'd', 'e'], 'f')).toEqual([
            'f',
            'a',
            'b',
            'c',
            'd',
        ]);
    });

    it('restores a pending search until it is forgotten', () => {
        rememberPending({ q: 'Laravel' });
        expect(readPending()).toEqual({ q: 'Laravel' });

        forgetPending();
        expect(readPending()).toBeNull();
    });

    it('drops a pending search that expired or was tampered with', () => {
        rememberPending({ q: 'Laravel' });
        vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 25 * 60 * 60 * 1000);
        expect(readPending()).toBeNull();

        localStorage.setItem('guest:pending-search', 'not json');
        expect(readPending()).toBeNull();
    });
});
