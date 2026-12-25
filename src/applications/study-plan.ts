// Four weeks of study for the skills that are missing, and its calendar file.
import type { Course } from './courses.js';

const WEEKS = 4;
export const clampHours = (raw: unknown) => {
    const hours = typeof raw === 'string' && /^\d{1,4}$/.test(raw) ? Number(raw) : 5;
    return Math.max(1, Math.min(40, hours));
};

export interface PlanSkill {
    skill: string;
    name: string;
    hours: number;
    courses: Course[];
}
type Item = { skill: string; name: string; hours: number; course: { title: string; url: string } | null; part: number; parts: number; continues: boolean };

export function studyPlan(skills: PlanSkill[], hoursPerWeek: number, from = new Date()) {
    const start = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()));
    start.setUTCDate(start.getUTCDate() + ((8 - start.getUTCDay()) % 7));
    let totals = Array<number>(WEEKS).fill(0);
    const items: Item[][] = Array.from({ length: WEEKS }, () => []);
    const continues: { name: string; hours: number }[] = [];
    const leftOut: string[] = [];
    let week = 0;
    for (const skill of skills) {
        let remaining = Math.max(1, skill.hours);
        const pieces: { week: number; hours: number }[] = [];
        const taken = [...totals];
        let cursor = week;
        while (remaining > 0 && cursor < WEEKS) {
            const room = hoursPerWeek - taken[cursor];
            if (room <= 0) {
                cursor++;
                continue;
            }
            const take = Math.min(room, remaining);
            pieces.push({ week: cursor, hours: take });
            taken[cursor] += take;
            remaining -= take;
        }
        // No room at all: named, not squeezed in. Room for part of it: the rest goes on after the fourth week.
        if (!pieces.length) {
            leftOut.push(skill.name);
            continue;
        }
        if (remaining > 0) continues.push({ name: skill.name, hours: remaining });
        const free = skill.courses.find((c) => c.price === 'free' && c.curated);
        for (const [i, piece] of pieces.entries()) {
            items[piece.week].push({ skill: skill.skill, name: skill.name, hours: piece.hours, course: free ? { title: free.title, url: free.url } : null, part: i + 1, parts: pieces.length, continues: remaining > 0 && i === pieces.length - 1 });
        }
        totals = taken;
        week = Math.min(cursor, WEEKS - 1);
    }
    const weeks = items.map((list, i) => ({ week: i + 1, starts_on: new Date(start.getTime() + i * 7 * 86_400_000).toISOString().slice(0, 10), total: totals[i], items: list }));
    return { hours_per_week: hoursPerWeek, weeks, continues, left_out: leftOut };
}

const escapeText = (text: string) => text.replace(/[\\;,]/g, '\\$&').replace(/\r\n|\r|\n/g, '\\n');

/** Lines of at most 75 bytes, never cutting a character in two. */
function fold(line: string): string {
    const parts = [''];
    let size = 0;
    for (const character of line) {
        const bytes = Buffer.byteLength(character);
        if (size + bytes > 75) {
            parts.push(' ');
            size = 1;
        }
        parts[parts.length - 1] += character;
        size += bytes;
    }
    return parts.join('\r\n');
}

export function calendar(product: string, stamp: Date, events: { uid: string; date: string; summary: string; description: string; url: string | null }[]) {
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:-//${escapeText(product)}//EN`, 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
    for (const event of events) {
        const next = new Date(Date.parse(event.date) + 86_400_000).toISOString().slice(0, 10);
        lines.push('BEGIN:VEVENT', `UID:${event.uid}`, `DTSTAMP:${stamp.toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART;VALUE=DATE:${event.date.replaceAll('-', '')}`, `DTEND;VALUE=DATE:${next.replaceAll('-', '')}`, `SUMMARY:${escapeText(event.summary)}`);
        if (event.description) lines.push(`DESCRIPTION:${escapeText(event.description)}`);
        if (event.url) lines.push(`URL:${event.url}`);
        lines.push('TRANSP:TRANSPARENT', 'END:VEVENT');
    }
    lines.push('END:VCALENDAR');
    return `${lines.map(fold).join('\r\n')}\r\n`;
}
