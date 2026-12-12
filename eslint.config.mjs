import js from '@eslint/js';
import globals from 'globals';

// TypeScript sources are checked by `tsc --noEmit` (strict); ESLint here covers
// the JavaScript/MJS tooling around them. typescript-eslint is intentionally not
// used because 8.75 hard-errors when it sees TypeScript 7.x.
export default [
    {
        ignores: ['dist/**', 'node_modules/**', 'test/fixtures/**', 'test/test-output/**']
    },
    js.configs.recommended,
    {
        files: ['**/*.{js,mjs,cjs}'],
        languageOptions: {
            ecmaVersion: 2023,
            sourceType: 'module',
            globals: {
                ...globals.browser,
                ...globals.node
            }
        },
        rules: {
            curly: ['error', 'multi-line'],
            'no-unused-vars': ['error', {
                args: 'after-used',
                varsIgnorePattern: '^_',
                argsIgnorePattern: '^_',
                caughtErrors: 'none'
            }],
            'no-use-before-define': 'error',
            'no-cond-assign': 'off',
            'no-redeclare': 'off',
            'no-constant-condition': 'off',
            'no-prototype-builtins': 'off',
            'no-useless-assignment': 'off'
        }
    }
];
