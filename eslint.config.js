import js from '@eslint/js';
import ts from 'typescript-eslint';

export default ts.config(
    { ignores: ['dist', 'public', 'resources', 'extension', 'src/generated'] },
    js.configs.recommended,
    ...ts.configs.recommended,
);
