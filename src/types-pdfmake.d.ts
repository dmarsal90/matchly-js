declare module 'pdfmake' {
    const pdfmake: {
        setFonts(fonts: Record<string, Record<string, string>>): void;
        setUrlAccessPolicy(allow: (url: string) => boolean): void;
        setLocalAccessPolicy(allow: (path: string) => boolean): void;
        createPdf(document: object): { getBuffer(): Promise<Buffer> };
    };
    export default pdfmake;
}
