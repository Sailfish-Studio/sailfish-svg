import {describe, expect, it} from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

// Important: the tests run in a jsdom environment (see vitest.config.ts) so
// DOMPurify finds a real `window` when it is imported.
import sanitizeSvg from '../src/sanitize-svg.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

describe('sanitizeSvg', () => {
    // find all svg fixtures with filenames ending '.sanitized.svg', and compare their
    // content to the result when we run sanitizeSvg.sanitizeSvgText() on the raw versions
    it('compares svg content before and after sanitizing it', () => {
        const dirPath = path.resolve(__dirname, './fixtures/');
        const fixtureFilenames = fs.readdirSync(dirPath);
        // for simplicity, we'll call those existing '.sanitized.svg' files "correct"
        const correctSvgFilenames: string[] = [];
        fixtureFilenames.forEach(filename => {
            if (/^.*.sanitized.svg$/.test(filename)) {
                correctSvgFilenames.push(filename);
            }
        });
        expect(correctSvgFilenames.length).toBeGreaterThan(0);
        correctSvgFilenames.forEach(correctSvgFilename => {
            // load raw svg content and run it through sanitizeSvg.sanitizeSvgText()
            const rawSvgFilename = correctSvgFilename.replace('.sanitized.svg', '.svg');
            const rawSvgFilePath = path.resolve(__dirname, `./fixtures/${rawSvgFilename}`);
            const rawSvgString = fs.readFileSync(rawSvgFilePath).toString();
            const testSanitizedSvgString = sanitizeSvg.sanitizeSvgText(rawSvgString);

            // load "correct" content
            const correctSvgFilePath = path.resolve(__dirname, `./fixtures/${correctSvgFilename}`);
            const correctSvgString = fs.readFileSync(correctSvgFilePath).toString();

            expect(testSanitizedSvgString).toBe(correctSvgString);
        });
    });
});
