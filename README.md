# @sailfish/svg

SVG loading, normalization and sanitization for Sailfish Studio.

This package is used by `@sailfish/gui`, `@sailfish/vm`, `@sailfish/render` and
`@sailfish/paint` to import user-provided SVGs safely, apply the Scratch 2.0
"quirks mode" transformations, and render them to a `<canvas>`.

It is derived from
[scratchfoundation/scratch-svg-renderer](https://github.com/scratchfoundation/scratch-svg-renderer).

## Usage

The package is published as TypeScript source (`src/index.ts`), so bundlers and
Node's type stripping can consume it directly:

```js
import {
    loadSvgString,
    serializeSvgToString,
    sanitizeSvg,
    SVGRenderer,
    BitmapAdapter,
    fixForVanilla
} from '@sailfish/svg';

// Parse + normalize an SVG (throws if the document is not an SVG).
const svgTag = loadSvgString(svgString, false /* fromVersion2 */);

// Serialize it back, optionally inlining the fonts as data URIs.
const serialized = serializeSvgToString(svgTag, true);

// Sanitize untrusted SVG text/bytes.
const cleanText = sanitizeSvg.sanitizeSvgText(untrustedSvgText);
const cleanBytes = sanitizeSvg.sanitizeByteStream(untrustedSvgBytes);

// Quirks-mode renderer (deprecated; individual helpers are preferred).
const renderer = new SVGRenderer(canvas);
renderer.loadSVG(svgString, false, () => renderer.draw(1));
```

Both named exports and a default export object (the historical API shape) are
available.

## Development

```bash
bun install
bun run typecheck   # tsc --noEmit (strict)
bun run test        # vitest run (jsdom)
bun run lint        # eslint flat config
bun run build       # vite build -> dist/svg.mjs + dist/svg.cjs
```

Tests live in `test/*.test.ts` and the SVG fixtures in `test/fixtures/`.

## License

This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.

This program is based on [scratchfoundation/scratch-svg-renderer](https://github.com/scratchfoundation/scratch-svg-renderer), which is under this license:

```
Copyright (c) 2016, Massachusetts Institute of Technology
All rights reserved.

Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.

3. Neither the name of the copyright holder nor the names of its contributors may be used to endorse or promote products derived from this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```
