import type { User } from '../generated/prisma/client.js';

export {};

declare global {
    namespace Express {
        interface Request {
            user?: User;
            unread?: number;
        }
    }
}
