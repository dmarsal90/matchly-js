import { type ArgumentsHost, Catch, type CanActivate, type ExceptionFilter, type ExecutionContext, Injectable } from '@nestjs/common';
import type { Request, Response } from 'express';
import { InertiaService } from '../inertia/inertia.service.js';

export const PASSWORD_TIMEOUT_MS = 3 * 60 * 60 * 1000;

/** Stops a request that is not allowed yet and says where to send the person. */
export class Halt extends Error {
    constructor(
        readonly status: number,
        readonly url: string,
        readonly message: string,
    ) {
        super(message);
    }
}

const request = (context: ExecutionContext) => context.switchToHttp().getRequest<Request>();
const remember = (req: Request) => {
    if (req.method === 'GET') req.session.intended = req.originalUrl;
};

@Injectable()
export class SignedIn implements CanActivate {
    canActivate(context: ExecutionContext): boolean {
        const req = request(context);
        if (req.user) return true;
        remember(req);
        throw new Halt(401, '/login', 'Unauthenticated.');
    }
}

@Injectable()
export class Guest implements CanActivate {
    canActivate(context: ExecutionContext): boolean {
        if (!request(context).user) return true;
        throw new Halt(403, '/dashboard', 'Already signed in.');
    }
}

@Injectable()
export class Verified implements CanActivate {
    canActivate(context: ExecutionContext): boolean {
        const req = request(context);
        if (req.user?.emailVerifiedAt) return true;
        remember(req);
        throw new Halt(403, '/email/verify', 'Your email address is not verified.');
    }
}

/** Asks for the password again; accounts created through OAuth have none to ask for. */
@Injectable()
export class PasswordConfirmed implements CanActivate {
    canActivate(context: ExecutionContext): boolean {
        const req = request(context);
        if (!req.user?.password || Date.now() - (req.session.passwordConfirmedAt ?? 0) < PASSWORD_TIMEOUT_MS) return true;
        remember(req);
        throw new Halt(423, '/user/confirm-password', 'Password confirmation required.');
    }
}

export const wantsJson = (req: Request) => req.get('X-Inertia') !== 'true' && req.accepts(['html', 'json']) === 'json';

@Catch(Halt)
export class HaltFilter implements ExceptionFilter {
    constructor(private readonly inertia: InertiaService) {}

    catch(halt: Halt, host: ArgumentsHost) {
        const req = host.switchToHttp().getRequest<Request>();
        const res = host.switchToHttp().getResponse<Response>();
        if (wantsJson(req)) return res.status(halt.status).json({ message: halt.message });
        return this.inertia.redirect(res, halt.url);
    }
}
