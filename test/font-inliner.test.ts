import {beforeAll, describe, expect, it, vi} from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
// @sailfish/fonts imports .woff2 assets (transformed by Vite in the real build)
// and the font data never matters for these tests; the old tap setup relied on
// `getFonts()` throwing here. Stub it to the empty map it returns before loading.
vi.mock('@sailfish/fonts', () => ({default: () => ({})}));

import inlineSvgFonts from '../src/font-inliner.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

describe('inlineSvgFonts', () => {
    it('inlines custom font', () => {
        const fonts = {
            '"Custom Font 1", sans-serif': '@font-face { font-family: "Custom Font 1"; src: url(...); }',
            'Custom Font 2': '@font-face { font-family: "Custom Font 2"; src: url(...); }'
        };
        const svgString = fs.readFileSync(path.join(__dirname, './fixtures/custom-font.svg'), 'utf-8');
        const inlined = inlineSvgFonts(svgString, fonts);
        expect(
            inlined.includes('<style>@font-face { font-family: "Custom Font 1"; src: url(...); }</style>')
        ).toBe(true);
        expect(
            inlined.includes('<style>@font-face { font-family: "Custom Font 2"; src: url(...); }</style>')
        ).toBe(false);
    });

    it('custom font argument is optional', () => {
        const svgString = fs.readFileSync(path.join(__dirname, './fixtures/custom-font.svg'), 'utf-8');
        const inlined = inlineSvgFonts(svgString);
        expect(inlined.includes('<defs><style></style></defs>')).toBe(true);
    });
});
