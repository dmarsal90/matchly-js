import type { NextFunction, Request, Response } from 'express';

/** PostgreSQL refuses the NUL character in text, and no form of ours sends it. */
function unreadable(input: unknown): boolean {
    // A list instead of recursion: the nesting depth is the sender's choice.
    const pending = [input];
    while (pending.length) {
        const value = pending.pop();
        if (typeof value === 'string' && value.includes('\0')) return true;
        if (!value || typeof value !== 'object') continue;
        for (const [key, inner] of Object.entries(value)) {
            if (key.includes('\0')) return true;
            pending.push(inner);
        }
    }
    return false;
}

export function refuseUnreadable(req: Request, res: Response, next: NextFunction) {
    if (unreadable(req.body)) res.status(400).end();
    else next();
}
