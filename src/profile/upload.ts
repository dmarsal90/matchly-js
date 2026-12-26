import type { Request, Response } from 'express';
import multer from 'multer';
import type { PrismaService } from '../shared/prisma.service.js';
import { MAX_CV_KILOBYTES } from './options.js';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_CV_KILOBYTES * 1024, files: 1, fields: 5, parts: 8 }, defParamCharset: 'utf8' }).single('file');
const reload = (req: Request) => new Promise<boolean>((done) => req.session.reload((error) => done(!error)));

/** False, and the session is left untouched, when it ended while something slow was going on. */
export async function stillSignedIn(prisma: PrismaService, req: Request, userId: number, version: number) {
    const alive = (await reload(req)) && req.session.userId === userId && (await prisma.user.count({ where: { id: userId, sessionVersion: version } })) === 1;
    if (!alive) (req as { session?: unknown }).session = undefined;
    return alive;
}

/**
 * Reads one small file. A file can take minutes to arrive, so the session is checked again
 * afterwards: if it ended meanwhile, `gone` is true and the session must not be saved back.
 */
export async function receive(prisma: PrismaService, req: Request, res: Response) {
    const { id: userId, sessionVersion: version } = req.user!;
    const error = await new Promise<unknown>((done) => upload(req, res, done));
    const alive = await stillSignedIn(prisma, req, userId, version);
    const rule = error ? ((error as { code?: string }).code === 'LIMIT_FILE_SIZE' ? 'validation.max.file' : 'validation.uploaded') : req.file ? null : 'validation.required';
    const consent = ['1', 'true', 'on', 'yes'].includes(req.body?.consent as string);
    return { gone: !alive, rule, consent, version, file: req.file };
}
