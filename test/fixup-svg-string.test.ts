import {describe, expect, it} from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {DOMParser} from '@xmldom/xmldom';
import fixupSvgString from '../src/fixup-svg-string.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// The browser DOMParser throws on errors by default, replicate that here
// by customizing the error callback to throw for errors (not warnings).
const domParser = new DOMParser({
    onError: (level: 'warning' | 'error' | 'fatalError', message: string): void => {
        if (level === 'error' || level === 'fatalError') {
            throw new Error(message);
        }
    }
});

describe('fixupSvgString', () => {
    it('should make parsing fixtures not throw', () => {
        const filePath = path.resolve(__dirname, './fixtures/hearts.svg');
        const svgString = fs.readFileSync(filePath)
            .toString();
        const fixed = fixupSvgString(svgString);

        // Make sure undefineds aren't being written into the file
        expect(fixed.indexOf('undefined')).toBe(-1);
        expect(() => {
            domParser.parseFromString(fixed, 'text/xml');
        }).not.toThrow();
    });
});
