import inertia from '@inertiajs/vite';
import tailwindcss from '@tailwindcss/vite';
import vue from '@vitejs/plugin-vue';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

export default defineConfig({
    base: '/build/',
    publicDir: false,
    resolve: { alias: { '@': fileURLToPath(new URL('./resources/js', import.meta.url)) } },
    build: {
        outDir: 'public/build',
        manifest: true,
        rollupOptions: { input: ['resources/js/app.ts', 'resources/css/app.css'] },
    },
    plugins: [
        inertia({ ssr: false }),
        tailwindcss(),
        vue({ template: { transformAssetUrls: { base: null, includeAbsolute: false } } }),
    ],
});
