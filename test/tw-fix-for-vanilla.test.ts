import {beforeAll, describe, expect, it} from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {DOMParser as XmldomDOMParser, XMLSerializer as XmldomXMLSerializer} from '@xmldom/xmldom';
import fixForVanilla from '../src/tw-fix-for-vanilla.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// `fixForVanilla` is written against the globals available in the browser (and in
// our old tap setup these were supplied by xmldom). Point the globals at xmldom so
// the serialized output matches the checked-in `.fixed.svg` fixtures.
beforeAll(() => {
    const globals = globalThis as unknown as Record<string, unknown>;
    globals.DOMParser = XmldomDOMParser;
    globals.XMLSerializer = XmldomXMLSerializer;
});

describe('fixForVanilla', () => {
    it('fixes fixtures as expected', () => {
        const fixtureDir = path.join(__dirname, 'fixtures');
        const allFixtureNames = fs.readdirSync(fixtureDir).sort();

        for (const fixtureName of allFixtureNames) {
            if (fixtureName.endsWith('.fixed.svg')) continue;

            const inputPath = path.join(fixtureDir, fixtureName);
            // Don't *need* to convert Buffer to Uint8Array, but in the actual website we will
            // be using Uint8Array so this ensures we don't accidentally rely on Buffer methods.
            const inputData = new Uint8Array(fs.readFileSync(inputPath));

            const actualFixed = fixForVanilla(inputData);

            // If there is no .fixed.svg, then we expect no change.
            const expectedPath = path.join(fixtureDir, fixtureName.replace(/\.svg$/, '.fixed.svg'));
            if (fs.existsSync(expectedPath)) {
                const expectedFixed = fs.readFileSync(expectedPath, 'utf-8');
                expect(new TextDecoder().decode(actualFixed)).toBe(expectedFixed);
            } else {
                // Output should be pointer to the input, not a copy
                expect(actualFixed).toBe(inputData);
            }
        }
    });
});
