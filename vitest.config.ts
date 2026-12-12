import {defineConfig} from 'vitest/config';

export default defineConfig({
    test: {
        include: ['test/**/*.test.ts'],
        // jsdom because DOMPurify, DOMParser, XMLSerializer and the test
        // fixtures all expect a browser-like environment.
        environment: 'jsdom'
    }
});
