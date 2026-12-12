import inlineSvgFonts from './font-inliner.ts';
import type {CustomFontFaces} from './font-inliner.ts';

/**
 * Serialize a given SVG DOM to a string.
 * @param svgTag The SVG element to serialize.
 * @param injectFonts True if fonts should be included in the SVG as
 *     base64 data. Use an object to specify custom fonts.
 * @returns String representing current SVG data.
 */
const serializeSvgToString = (
    svgTag: SVGSVGElement,
    injectFonts?: boolean | CustomFontFaces
): string => {
    const serializer = new XMLSerializer();
    let string = serializer.serializeToString(svgTag);
    if (injectFonts) {
        string = inlineSvgFonts(string, injectFonts);
    }
    return string;
};

export default serializeSvgToString;
