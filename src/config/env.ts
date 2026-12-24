export interface Env {
    databaseUrl: string;
    appKey: string;
    appUrl: string;
    port: number;
    production: boolean;
}

export function loadEnv(source: NodeJS.ProcessEnv): Env {
    const databaseUrl = source.DATABASE_URL;
    const appKey = source.APP_KEY;
    if (!databaseUrl) throw new Error('Falta DATABASE_URL');
    if (!appKey || Buffer.byteLength(appKey) < 32) throw new Error('APP_KEY debe tener 32 bytes o más');
    const port = Number(source.PORT) || 3000;
    return {
        databaseUrl,
        appKey,
        appUrl: source.APP_URL || `http://localhost:${port}`,
        port,
        production: source.NODE_ENV === 'production',
    };
}
