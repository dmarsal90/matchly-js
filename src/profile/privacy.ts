import { decrypt, decryptBytes } from '../identity/crypto.js';
import type { PrismaService } from '../shared/prisma.service.js';
import { files as storage } from '../shared/storage.js';

/** The career data of one person, for their export. */
export async function profileExport(prisma: PrismaService, userId: number) {
    const profile = await prisma.profile.findUnique({ where: { userId } });
    const documents = await prisma.cvDocument.findMany({ where: { userId }, orderBy: { id: 'asc' } });
    const skills = await prisma.userSkill.findMany({ where: { userId }, orderBy: { id: 'asc' } });
    const files: Record<string, Uint8Array> = {};
    const cvs = [];
    for (const document of documents) {
        const file = `files/profile/${document.id}-${decrypt(document.originalName).replace(/[/\\\0]/g, '_')}`;
        files[file] = decryptBytes(await storage.get(document.path));
        cvs.push({ id: document.id, file, uploaded_at: document.createdAt, is_primary: document.isPrimary, extracted_text: document.extractedText && decrypt(document.extractedText) });
    }
    const imports = await prisma.profileImport.findMany({ where: { userId }, orderBy: { id: 'asc' } });
    return {
        files,
        section: {
            profile: profile && { ...profile, id: undefined, userId: undefined, phone: profile.phone && decrypt(profile.phone) },
            cv_documents: cvs,
            skills: skills.map(({ source, skill, name, level, years, lastUsedYear, evidence }) => ({ source, skill, name, level, years: years?.toNumber() ?? null, last_used_year: lastUsedYear, evidence })),
            imports: imports.map((i) => ({ source: i.source, status: i.status, reference: i.reference, imported_at: i.createdAt, confirmed_at: i.confirmedAt, data: i.payload && (JSON.parse(decrypt(i.payload)) as unknown) })),
        },
    };
}

/** Removes every CV of one person: the files first, so a failure leaves nothing orphaned. */
export async function removeCvs(prisma: PrismaService, userId: number): Promise<void> {
    const documents = await prisma.cvDocument.findMany({ where: { userId }, select: { id: true, path: true } });
    await storage.remove(documents.map((document) => document.path));
    await prisma.cvDocument.deleteMany({ where: { id: { in: documents.map((document) => document.id) } } });
}
