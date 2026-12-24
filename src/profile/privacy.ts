import { decrypt, decryptBytes } from '../identity/crypto.js';
import type { PrismaService } from '../shared/prisma.service.js';

/** The career data of one person, for their export. */
export async function profileExport(prisma: PrismaService, userId: number) {
    const profile = await prisma.profile.findUnique({ where: { userId } });
    const documents = await prisma.cvDocument.findMany({ where: { userId }, orderBy: { id: 'asc' } });
    const skills = await prisma.userSkill.findMany({ where: { userId }, orderBy: { id: 'asc' } });
    const files: Record<string, Uint8Array> = {};
    const cvs = documents.map((document) => {
        const file = `files/profile/${document.id}-${decrypt(document.originalName).replace(/[/\\\0]/g, '_')}`;
        files[file] = decryptBytes(document.content);
        return { id: document.id, file, uploaded_at: document.createdAt, is_primary: document.isPrimary, extracted_text: document.extractedText && decrypt(document.extractedText) };
    });
    return {
        files,
        section: {
            profile: profile && { ...profile, id: undefined, userId: undefined, phone: profile.phone && decrypt(profile.phone) },
            cv_documents: cvs,
            skills: skills.map(({ source, skill, name, level, years, lastUsedYear }) => ({ source, skill, name, level, years: years?.toNumber() ?? null, last_used_year: lastUsedYear })),
        },
    };
}
