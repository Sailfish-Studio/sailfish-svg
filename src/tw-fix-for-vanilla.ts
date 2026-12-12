/**
 * If an SVG has width and height set to 100%, as some tools like Affinity Designer
 * output, then vanilla scratch-svg-renderer will fail to draw anything on the stage.
 * Based on: https://github.com/ScratchAddons/ScratchAddons/pull/748
 * Upstream bug: https://github.com/scratchfoundation/scratch-svg-renderer/issues/124
 * @param svgTag <svg> element, modified in-place.
 * @returns True if a change was made.
 */
const removeWidthAndHeight100Percent = (svgTag: SVGSVGElement): boolean => {
    if (svgTag.getAttribute('width') === '100%' && svgTag.getAttribute('height') === '100%') {
        svgTag.removeAttribute('width');
        svgTag.removeAttribute('height');
        return true;
    }
    return false;
};

/**
 * The paper.js used by vanilla doesn't handle rounded <rect> properly when they have only rx/ry
 * set instead of both. While this is fixed in our paper.js fork, to ensure the project looks
 * correct if someone imports the project into vanilla, we'll add the missing attribute.
 * Upstream bug: https://github.com/paperjs/paper.js/issues/1863
 * @param svgTag <svg> element, modified in-place.
 * @returns True if a change was made.
 */
const workaroundPaperRoundedRectangleBug = (svgTag: SVGSVGElement): boolean => {
    let changed = false;

    const recurse = (element: Element): void => {
        if (element.tagName === 'rect') {
            if (element.hasAttribute('rx') && !element.hasAttribute('ry')) {
                changed = true;
                element.setAttribute('ry', element.getAttribute('rx') ?? '');
            } else if (element.hasAttribute('ry') && !element.hasAttribute('rx')) {
                changed = true;
                element.setAttribute('rx', element.getAttribute('ry') ?? '');
            }
        }

        const childNodes = element.childNodes;
        if (childNodes) {
            for (const child of Array.from(childNodes)) {
                recurse(child as Element);
            }
        }
    };

    recurse(svgTag);
    return changed;
};

/**
 * Applies fixes to an SVG to improve how it will behave in vanilla Scratch.
 * Unlike the regular loadSvgString(), this should be called once when the SVG
 * is first imported instead of each time the SVG loads.
 * @param rawData Raw SVG bytes
 * @returns Fixed SVG bytes. Could be the same object as `rawData`
 */
const fixForVanilla = (rawData: Uint8Array): Uint8Array => {
    const decoded = new TextDecoder().decode(rawData);
    let svgDom: Document;
    try {
        svgDom = new DOMParser().parseFromString(decoded, 'image/svg+xml');
    } catch (e) {
        // Neither fix below can be applied to XML we cannot parse. The old,
        // lenient parser used to recover from these documents; the maintained
        // parser rejects them. Returning the input untouched keeps importing a
        // malformed file from crashing the caller.
        return rawData;
    }
    const svgTag = svgDom.documentElement as unknown as SVGSVGElement;

    let changed = false;
    // To avoid short-circuiting, call the function on the left side of the ||
    changed = removeWidthAndHeight100Percent(svgTag) || changed;
    changed = workaroundPaperRoundedRectangleBug(svgTag) || changed;

    if (changed) {
        const svgText = new XMLSerializer().serializeToString(svgDom);
        return new TextEncoder().encode(svgText);
    }

    // No reason to serialize and re-encode
    return rawData;
};

export default fixForVanilla;
