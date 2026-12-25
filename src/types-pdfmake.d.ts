declare module 'pdfmake' {
    const pdfmake: {
        setFonts(fonts: Record<string, Record<string, string>>): void;
        setUrlAccessPolicy(allow: (url: string) => boolean): void;
        setLocalAccessPolicy(allow: (path: string) => boolean): void;
        createPdf(document: object): { getBuffer(): Promise<Buffer> };
    };
    export default pdfmake;
}

declare module 'fontkit' {
    export interface Font {
        unitsPerEm: number;
        hasGlyphForCodePoint(code: number): boolean;
        layout(text: string): { advanceWidth: number };
    }
    export function openSync(path: string): Font;
}
