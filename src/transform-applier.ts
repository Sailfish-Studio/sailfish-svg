import * as Matrix from 'transformation-matrix';
import type {Matrix as MatrixValue} from 'transformation-matrix';
import SvgElement from './svg-element.ts';
import log from './util/log.ts';

/**
 * @fileOverview Apply transforms to match stroke width appearance in 2.0 and 3.0
 */

interface Point {
    x: number;
    y: number;
}

/** Bounding box shape; `DOMRect` satisfies it structurally. */
interface BBox {
    x: number;
    y: number;
    width: number;
    height: number;
}

/** Radius/rotation triple of a transformed ellipse. */
interface TransformedEllipse {
    radiusX: number;
    radiusY: number;
    rotation: number;
}

const roundTo4Places = function (num: number): number {
    return Math.round(num * 1e4) / 1e4;
};

// Adapted from paper.js's Path.applyTransform
const _parseTransform = function (domElement: Element): MatrixValue {
    let matrix = Matrix.identity();
    const string = domElement.getAttribute('transform');
    if (!string) return matrix;
    // https://www.w3.org/TR/SVG/types.html#DataTypeTransformList
    // Parse SVG transform string. First we split at /)\s*/, to separate
    // commands
    const transforms = string.split(/\)\s*/g);
    for (const transform of transforms) {
        if (!transform) break;
        // Command come before the '(', values after
        const parts = transform.split(/\(\s*/);
        const command = (parts[0] ?? '').trim();
        const valuesPart = parts[1];
        if (valuesPart === undefined) continue;
        // Convert values to floats
        const v = valuesPart.split(/[\s,]+/g).map(parseFloat);
        switch (command) {
        case 'matrix':
            matrix = Matrix.compose(matrix, {
                a: v[0] ?? 0,
                b: v[1] ?? 0,
                c: v[2] ?? 0,
                d: v[3] ?? 0,
                e: v[4] ?? 0,
                f: v[5] ?? 0
            });
            break;
        case 'rotate':
            matrix = Matrix.compose(matrix, Matrix.rotateDEG(v[0] ?? 0, v[1] || 0, v[2] || 0));
            break;
        case 'translate':
            matrix = Matrix.compose(matrix, Matrix.translate(v[0] ?? 0, v[1] || 0));
            break;
        case 'scale':
            matrix = Matrix.compose(matrix, Matrix.scale(v[0] ?? 0, v[1] || v[0] || 0));
            break;
        case 'skewX':
            matrix = Matrix.compose(matrix, Matrix.skew((v[0] ?? 0) * Math.PI / 180, 0));
            break;
        case 'skewY':
            matrix = Matrix.compose(matrix, Matrix.skew(0, (v[0] ?? 0) * Math.PI / 180));
            break;
        default:
            log.error(`Couldn't parse: ${command}`);
        }
    }
    return matrix;
};

// Adapted from paper.js's Matrix.decompose
// Given a matrix, return the x and y scale factors of the matrix
const _getScaleFactor = function (matrix: MatrixValue): Point {
    const a = matrix.a;
    const b = matrix.b;
    const c = matrix.c;
    const d = matrix.d;
    const det = (a * d) - (b * c);

    if (a !== 0 || b !== 0) {
        const r = Math.sqrt((a * a) + (b * b));
        return {x: r, y: det / r};
    }
    if (c !== 0 || d !== 0) {
        const s = Math.sqrt((c * c) + (d * d));
        return {x: det / s, y: s};
    }
    // a = b = c = d = 0
    return {x: 0, y: 0};
};

// Returns null if matrix is not invertible. Otherwise returns given ellipse
// transformed by transform, an object {radiusX, radiusY, rotation}.
const _calculateTransformedEllipse = function (
    radiusX: number,
    radiusY: number,
    theta: number,
    transform: MatrixValue
): TransformedEllipse | null {
    theta = -theta * Math.PI / 180;
    const a = transform.a;
    const b = -transform.c;
    const c = -transform.b;
    const d = transform.d;
    // Since other parameters determine the translation of the ellipse in SVG, we do not need to worry
    // about what e and f are.
    const det = (a * d) - (b * c);
    // Non-invertible matrix
    if (det === 0) return null;

    // rotA, rotB, and rotC represent Ax^2 + Bxy + Cy^2 = 1 coefficients for a rotated ellipse formula
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    const sin2T = Math.sin(2 * theta);
    const rotA = (cosT * cosT / radiusX / radiusX) + (sinT * sinT / radiusY / radiusY);
    const rotB = (sin2T / radiusX / radiusX) - (sin2T / radiusY / radiusY);
    const rotC = (sinT * sinT / radiusX / radiusX) + (cosT * cosT / radiusY / radiusY);

    // Calculate the ellipse formula of the transformed ellipse
    // A, B, and C represent Ax^2 + Bxy + Cy^2 = 1 / det / det coefficients in a transformed ellipse formula
    // scaled by inverse det squared (to preserve accuracy)
    const A = ((rotA * d * d) - (rotB * d * c) + (rotC * c * c));
    const B = ((-2 * rotA * b * d) + (rotB * a * d) + (rotB * b * c) - (2 * rotC * a * c));
    const C = ((rotA * b * b) - (rotB * a * b) + (rotC * a * a));

    // Derive new radii and theta from the transformed ellipse formula
    const newRadiusXOverDet = Math.sqrt(2) *
        Math.sqrt(
            (A + C - Math.sqrt(((A - C) * (A - C)) + (B * B))) /
            ((-B * B) + (4 * A * C))
        );
    const newRadiusYOverDet = 1 / Math.sqrt(A + C - (1 / newRadiusXOverDet / newRadiusXOverDet));
    const inverseSquaredRadiusX = 1 / newRadiusXOverDet / newRadiusXOverDet;
    const inverseSquaredRadiusY = 1 / newRadiusYOverDet / newRadiusYOverDet;
    if (Math.abs(inverseSquaredRadiusX - inverseSquaredRadiusY) <=
        1e-6 * Math.max(inverseSquaredRadiusX, inverseSquaredRadiusY)) {
        return {
            radiusX: newRadiusXOverDet * det,
            radiusY: newRadiusYOverDet * det,
            rotation: 0
        };
    }
    let temp = (A - inverseSquaredRadiusX) / (inverseSquaredRadiusY - inverseSquaredRadiusX);
    if (temp < 0 && Math.abs(temp) < 1e-8) temp = 0; // Fix floating point issue
    temp = Math.sqrt(temp);
    if (Math.abs(1 - temp) < 1e-8) temp = 1; // Fix floating point issue
    // Solve for which of the two possible thetas is correct
    let newTheta = Math.asin(temp);
    temp = (B / (inverseSquaredRadiusX - inverseSquaredRadiusY));
    const newTheta2 = -newTheta;
    if (Math.abs(Math.sin(2 * newTheta2) - temp) <
        Math.abs(Math.sin(2 * newTheta) - temp)) {
        newTheta = newTheta2;
    }

    return {
        radiusX: newRadiusXOverDet * det,
        radiusY: newRadiusYOverDet * det,
        rotation: -newTheta * 180 / Math.PI
    };
};

// Adapted from paper.js's PathItem.setPathData
const _transformPath = function (pathString: string, transform: MatrixValue): string {
    if (!transform || Matrix.toString(transform) === Matrix.toString(Matrix.identity())) {
        return pathString;
    }
    // First split the path data into parts of command-coordinates pairs
    // Commands are any of these characters: mzlhvcsqta
    const parts = pathString.match(/[mlhvcsqtaz][^mlhvcsqtaz]*/ig);
    if (!parts) return '';
    let coords: string[];
    let relative = false;
    let previous: string | undefined;
    let control: Point | undefined;
    let current: Point = {x: 0, y: 0};
    let start: Point = {x: 0, y: 0};
    let result = '';

    const getCoord = function (index: number, coord: 'x' | 'y'): number {
        let val = Number(coords[index]);
        if (relative) {
            val += current[coord];
        }
        return val;
    };

    const getPoint = function (index: number): Point {
        return {x: getCoord(index, 'x'), y: getCoord(index + 1, 'y')};
    };

    // Returns the transformed point as a string
    const getString = function (point: Point): string {
        const transformed = Matrix.applyToPoint(transform, point);
        return `${roundTo4Places(transformed.x)} ${roundTo4Places(transformed.y)} `;
    };

    for (let i = 0, l = parts.length; i < l; i++) {
        const part = parts[i] as string;
        const command = part[0] as string;
        const lower = command.toLowerCase();
        // Match all coordinate values
        coords = part.match(/[+-]?(?:\d*\.\d+|\d+\.?)(?:[eE][+-]?\d+)?/g) ?? [];
        const length = coords.length;
        relative = command === lower;
        // Fix issues with z in the middle of SVG path data, not followed by
        // a m command, see paper.js#413:
        if (previous === 'z' && !/[mz]/.test(lower)) {
            result += `M ${current.x} ${current.y} `;
        }
        switch (lower) {
        case 'm': // Move to
        case 'l': // Line to
        {
            let move = lower === 'm';
            for (let j = 0; j < length; j += 2) {
                result += move ? 'M ' : 'L ';
                current = getPoint(j);
                result += getString(current);
                if (move) {
                    start = current;
                    move = false;
                }
            }
            control = current;
            break;
        }
        case 'h': // Horizontal line
        case 'v': // Vertical line
        {
            const coord = lower === 'h' ? 'x' : 'y';
            current = {x: current.x, y: current.y}; // Clone as we're going to modify it.
            for (let j = 0; j < length; j++) {
                current[coord] = getCoord(j, coord);
                result += `L ${getString(current)}`;
            }
            control = current;
            break;
        }
        case 'c':
            // Cubic Bezier curve
            for (let j = 0; j < length; j += 6) {
                const handle1 = getPoint(j);
                control = getPoint(j + 2);
                current = getPoint(j + 4);
                result += `C ${getString(handle1)}${getString(control)}${getString(current)}`;
            }
            break;
        case 's':
            // Smooth cubic Bezier curve
            for (let j = 0; j < length; j += 4) {
                const handle1 = /[cs]/.test(previous ?? '') ?
                    {x: (current.x * 2) - (control as Point).x, y: (current.y * 2) - (control as Point).y} :
                    current;
                control = getPoint(j);
                current = getPoint(j + 2);

                result += `C ${getString(handle1)}${getString(control)}${getString(current)}`;
                previous = lower;
            }
            break;
        case 'q':
            // Quadratic Bezier curve
            for (let j = 0; j < length; j += 4) {
                control = getPoint(j);
                current = getPoint(j + 2);
                result += `Q ${getString(control)}${getString(current)}`;
            }
            break;
        case 't':
            // Smooth quadratic Bezier curve
            for (let j = 0; j < length; j += 2) {
                control = /[qt]/.test(previous ?? '') ?
                    {x: (current.x * 2) - (control as Point).x, y: (current.y * 2) - (control as Point).y} :
                    current;
                current = getPoint(j);

                result += `Q ${getString(control)}${getString(current)}`;
                previous = lower;
            }
            break;
        case 'a':
            // Elliptical arc curve
            for (let j = 0; j < length; j += 7) {
                current = getPoint(j + 5);
                const rx = Number(coords[j]);
                const ry = Number(coords[j + 1]);
                const rotation = Number(coords[j + 2]);
                const largeArcFlag = Number(coords[j + 3]);
                let clockwiseFlag = Number(coords[j + 4]);
                const newEllipse = _calculateTransformedEllipse(rx, ry, rotation, transform);
                const matrixScale = _getScaleFactor(transform);
                if (newEllipse) {
                    if ((matrixScale.x > 0 && matrixScale.y < 0) ||
                        (matrixScale.x < 0 && matrixScale.y > 0)) {
                        clockwiseFlag = clockwiseFlag ^ 1;
                    }
                    result += `A ${roundTo4Places(Math.abs(newEllipse.radiusX))} ` +
                        `${roundTo4Places(Math.abs(newEllipse.radiusY))} ` +
                        `${roundTo4Places(newEllipse.rotation)} ${largeArcFlag} ` +
                        `${clockwiseFlag} ${getString(current)}`;
                } else {
                    result += `L ${getString(current)}`;
                }
            }
            break;
        case 'z':
            // Close path
            result += `Z `;
            // Correctly handle relative m commands, see paper.js#1101:
            current = start;
            break;
        }
        previous = lower;
    }
    return result;
};

const GRAPHICS_ELEMENTS = ['circle', 'ellipse', 'image', 'line', 'path', 'polygon', 'polyline', 'rect', 'text', 'use'];
const CONTAINER_ELEMENTS = ['a', 'defs', 'g', 'marker', 'glyph', 'missing-glyph', 'pattern', 'svg', 'switch', 'symbol'];
const _isContainerElement = function (element: Element): boolean {
    return Boolean(element.tagName) && CONTAINER_ELEMENTS.includes(element.tagName.toLowerCase());
};
const _isGraphicsElement = function (element: Element): boolean {
    return Boolean(element.tagName) && GRAPHICS_ELEMENTS.includes(element.tagName.toLowerCase());
};
const _isPathWithTransformAndStroke = function (element: Element, strokeWidth: number | string): boolean {
    // Callers recurse through every child node, including text nodes.
    if (element.nodeType !== 1) return false;
    const ownStrokeWidth = element.getAttribute('stroke-width');
    const resolvedStrokeWidth = ownStrokeWidth !== null ? Number(ownStrokeWidth) : Number(strokeWidth);
    return Boolean(resolvedStrokeWidth) &&
        Boolean(element.tagName) && element.tagName.toLowerCase() === 'path' &&
        Boolean(element.getAttribute('d'));
};
const _quadraticMean = function (a: number, b: number): number {
    return Math.sqrt(((a * a) + (b * b)) / 2);
};

const _createGradient = function (
    gradientId: string,
    svgTag: SVGSVGElement,
    bbox: BBox,
    matrix: MatrixValue
): string | null {
    interface ValueOptions {
        isString?: boolean;
        allowNull?: boolean;
        allowPercent?: boolean;
        defaultValue?: string;
    }

    // Adapted from Paper.js's SvgImport.getValue
    const getValue = function (node: Element, name: string, options: ValueOptions = {}): number | string | null {
        const {isString = false, allowNull = false, allowPercent = false, defaultValue} = options;
        // Interpret value as number. Never return NaN, but 0 instead.
        // If the value is a sequence of numbers, parseFloat will
        // return the first occurring number, which is enough for now.
        let value = SvgElement.get(node, name);
        let res: number | string | null;
        if (value === null) {
            if (defaultValue) {
                res = defaultValue;
                if (/%\s*$/.test(res)) {
                    value = defaultValue;
                    res = parseFloat(value);
                }
            } else if (allowNull) {
                res = null;
            } else if (isString) {
                res = '';
            } else {
                res = 0;
            }
        } else if (isString) {
            res = value;
        } else {
            res = parseFloat(value);
        }
        // Support for dimensions in percentage of the root size. If root-size
        // is not set (e.g. during <defs>), just scale the percentage value to
        // 0..1, as required by gradients with gradientUnits="objectBoundingBox"
        if (value !== null && /%\s*$/.test(value)) {
            const size = allowPercent ? 1 : bbox[/x|^width/.test(name) ? 'width' : 'height'];
            const numericRes = typeof res === 'number' ? res : parseFloat(String(res));
            return numericRes / 100 * size;
        }
        return res;
    };

    const getStringValue = (node: Element, name: string): string => {
        const value = getValue(node, name, {isString: true});
        return typeof value === 'string' ? value : '';
    };

    const toNumber = (value: number | string | null): number | null => {
        if (typeof value === 'number') return value;
        if (typeof value === 'string') return parseFloat(value);
        return null;
    };

    const getNumberValue = (node: Element, name: string, options: ValueOptions = {}): number => {
        // A string result can only come from a string `defaultValue` such as '1';
        // the original JavaScript coerced it in arithmetic, so do that explicitly.
        return toNumber(getValue(node, name, options)) ?? 0;
    };

    const getOptionalNumberValue = (node: Element, name: string, options: ValueOptions = {}): number | null => {
        return toNumber(getValue(node, name, {...options, allowNull: true}));
    };

    const getPoint = function (
        node: Element,
        xName: string | undefined,
        yName: string | undefined,
        allowPercent: boolean,
        defaultX?: string,
        defaultY?: string
    ): Point {
        const x = getNumberValue(node, xName || 'x', {allowPercent, defaultValue: defaultX});
        const y = getNumberValue(node, yName || 'y', {allowPercent, defaultValue: defaultY});
        return {x, y};
    };

    const getOptionalPoint = function (
        node: Element,
        xName: string | undefined,
        yName: string | undefined,
        allowPercent: boolean,
        defaultX?: string,
        defaultY?: string
    ): Point | null {
        const x = getOptionalNumberValue(node, xName || 'x', {allowPercent, defaultValue: defaultX});
        const y = getOptionalNumberValue(node, yName || 'y', {allowPercent, defaultValue: defaultY});
        return x === null || y === null ? null : {x, y};
    };

    let defsElements = Array.from(svgTag.getElementsByTagName('defs'));
    let defs: Element;
    if (defsElements.length === 0) {
        defs = SvgElement.create('defs');
        svgTag.appendChild(defs);
    } else {
        defs = defsElements[0] as Element;
    }

    // Clone the old gradient. We'll make a new one, since the gradient might be reused elsewhere
    // with different transform matrix
    const oldGradient = svgTag.getElementById(gradientId);
    if (!oldGradient) return null;

    const radial = oldGradient.tagName.toLowerCase() === 'radialgradient';
    const newGradient = oldGradient.cloneNode(true /* deep */) as Element;

    // Give the new gradient a new ID
    let matrixString = Matrix.toString(matrix);
    matrixString = matrixString.substring(8, matrixString.length - 1);
    const newGradientId = `${gradientId}-${matrixString}`;
    newGradient.setAttribute('id', newGradientId);

    // This gradient already exists and was transformed before. Just reuse the already-transformed one.
    if (svgTag.getElementById(newGradientId)) {
        // This is the same code as in the end of the function, but I don't feel like wrapping the next 80 lines
        // in an `if (!svgTag.getElementById(newGradientId))` block
        return `url(#${newGradientId})`;
    }

    const scaleToBounds = getStringValue(newGradient, 'gradientUnits') !==
                'userSpaceOnUse';
    let origin: Point;
    // `destination`, `radius` and `focal` are only set (and read) by the branch
    // matching the gradient type; the defaults are never observable.
    let destination: Point = {x: 0, y: 0};
    let radius = 0;
    let focal: Point | null = null;
    if (radial) {
        origin = getPoint(newGradient, 'cx', 'cy', scaleToBounds, '50%', '50%');
        radius = getNumberValue(newGradient, 'r', {allowPercent: scaleToBounds, defaultValue: '50%'});
        focal = getOptionalPoint(newGradient, 'fx', 'fy', scaleToBounds);
    } else {
        origin = getPoint(newGradient, 'x1', 'y1', scaleToBounds);
        destination = getPoint(newGradient, 'x2', 'y2', scaleToBounds, '1');
        if (origin.x === destination.x && origin.y === destination.y) {
            // If it's degenerate, use the color of the last stop, as described by
            // https://www.w3.org/TR/SVG/pservers.html#LinearGradientNotes
            const stops = newGradient.getElementsByTagName('stop');
            const lastStop = stops[stops.length - 1];
            const stopColor = lastStop ? lastStop.getAttribute('stop-color') : null;
            if (!lastStop || stopColor === null) {
                return null;
            }
            return stopColor;
        }
    }

    // Transform points
    // Emulate SVG's gradientUnits="objectBoundingBox"
    if (scaleToBounds) {
        const boundsMatrix = Matrix.compose(Matrix.translate(bbox.x, bbox.y), Matrix.scale(bbox.width, bbox.height));
        origin = Matrix.applyToPoint(boundsMatrix, origin);
        if (destination) destination = Matrix.applyToPoint(boundsMatrix, destination);
        if (radius !== undefined) {
            radius = _quadraticMean(bbox.width, bbox.height) * radius;
        }
        if (focal) focal = Matrix.applyToPoint(boundsMatrix, focal);
    }

    if (radial) {
        origin = Matrix.applyToPoint(matrix, origin);
        const matrixScale = _getScaleFactor(matrix);
        radius = _quadraticMean(matrixScale.x, matrixScale.y) * radius;
        if (focal) focal = Matrix.applyToPoint(matrix, focal);
    } else {
        const dot = (a: Point, b: Point): number => (a.x * b.x) + (a.y * b.y);
        const multiply = (coefficient: number, v: Point): Point => ({x: coefficient * v.x, y: coefficient * v.y});
        const add = (a: Point, b: Point): Point => ({x: a.x + b.x, y: a.y + b.y});
        const subtract = (a: Point, b: Point): Point => ({x: a.x - b.x, y: a.y - b.y});

        // The line through origin and gradientPerpendicular is the line at which the gradient starts
        let gradientPerpendicular = Math.abs(origin.x - destination.x) < 1e-8 ?
            add(origin, {x: 1, y: (origin.x - destination.x) / (destination.y - origin.y)}) :
            add(origin, {x: (destination.y - origin.y) / (origin.x - destination.x), y: 1});

        // Transform points
        gradientPerpendicular = Matrix.applyToPoint(matrix, gradientPerpendicular);
        origin = Matrix.applyToPoint(matrix, origin);
        destination = Matrix.applyToPoint(matrix, destination);

        // Calculate the direction that the gradient has changed to
        const originToPerpendicular = subtract(gradientPerpendicular, origin);
        const originToDestination = subtract(destination, origin);
        const gradientDirection = Math.abs(originToPerpendicular.x) < 1e-8 ?
            {x: 1, y: -originToPerpendicular.x / originToPerpendicular.y} :
            {x: -originToPerpendicular.y / originToPerpendicular.x, y: 1};

        // Set the destination so that the gradient moves in the correct direction, by projecting the destination vector
        // onto the gradient direction vector
        const projectionCoeff = dot(originToDestination, gradientDirection) / dot(gradientDirection, gradientDirection);
        const projection = multiply(projectionCoeff, gradientDirection);
        destination = {x: origin.x + projection.x, y: origin.y + projection.y};
    }

    // Put values back into svg
    if (radial) {
        newGradient.setAttribute('cx', String(roundTo4Places(origin.x)));
        newGradient.setAttribute('cy', String(roundTo4Places(origin.y)));
        newGradient.setAttribute('r', String(roundTo4Places(radius)));
        if (focal) {
            newGradient.setAttribute('fx', String(roundTo4Places(focal.x)));
            newGradient.setAttribute('fy', String(roundTo4Places(focal.y)));
        }
    } else {
        newGradient.setAttribute('x1', String(roundTo4Places(origin.x)));
        newGradient.setAttribute('y1', String(roundTo4Places(origin.y)));
        newGradient.setAttribute('x2', String(roundTo4Places(destination.x)));
        newGradient.setAttribute('y2', String(roundTo4Places(destination.y)));
    }
    newGradient.setAttribute('gradientUnits', 'userSpaceOnUse');
    defs.appendChild(newGradient);

    return `url(#${newGradientId})`;
};

// Adapted from paper.js's SvgImport.getDefinition
const _parseUrl = (value: string | null, windowRef: Window): string | null => {
    // When url() comes from a style property, '#'' seems to be missing on
    // WebKit. We also get variations of quotes or no quotes, single or
    // double, so handle it all with one regular expression:
    const match = value && value.match(/\((?:["'#]*)([^"')]+)/);
    const name = match && match[1];
    if (!name) return null;
    // This is required by Firefox, which can produce absolute
    // urls for local gradients, see paperjs#1001:
    const documentHref = windowRef.location.href.split('#')[0] ?? '';
    return windowRef ?
        name.replace(`${documentHref}#`, '') :
        name;
};

/** @type {Record<string, BBox>} */
const pathBBoxCache: Record<string, BBox> = Object.create(null);
/** @type {HTMLElement|null} */
let svgSpotOuter: HTMLElement | null = null;
/** @type {SVGSVGElement|null} */
let svgSpotSVG: SVGSVGElement | null = null;
/** @type {SVGPathElement|null} */
let svgSpotPath: SVGPathElement | null = null;

const getPathBBox = (element: Element, windowRef: Window): BBox => {
    const d = element.getAttribute('d') ?? '';
    if (Object.prototype.hasOwnProperty.call(pathBBoxCache, d)) {
        return pathBBoxCache[d] as BBox;
    }

    // Re-use the elements when we can. Repeatededly appending and removing elements
    // can cause performance problems with browser extensions that heavily use
    // MutationObserver.
    if (!svgSpotOuter || !svgSpotSVG || !svgSpotPath) {
        const doc = windowRef.document;
        svgSpotOuter = doc.createElement('span');
        svgSpotSVG = doc.createElementNS(SvgElement.svg, 'svg') as unknown as SVGSVGElement;
        svgSpotPath = doc.createElementNS(SvgElement.svg, 'path') as unknown as SVGPathElement;

        // Our test element needs to be in the document and not display: none
        // when we call getBBox().
        svgSpotOuter.className = 'scratch-svg-renderer-bbox';
        svgSpotOuter.style.visibility = 'hidden';
        svgSpotOuter.style.position = 'absolute';
        svgSpotOuter.style.top = '-10000px';
        svgSpotOuter.style.left = '-10000px';
        svgSpotOuter.ariaHidden = 'true';

        svgSpotSVG.appendChild(svgSpotPath);
        svgSpotOuter.appendChild(svgSpotSVG);
        document.body.appendChild(svgSpotOuter);
    }

    svgSpotPath.setAttribute('d', d);
    const bbox = svgSpotSVG.getBBox();
    pathBBoxCache[d] = bbox;
    return bbox;
};

/**
 * Scratch 2.0 displays stroke widths in a "normalized" way, that is,
 * if a shape with a stroke width has a transform applied, it will be
 * rendered with a stroke that is the same width all the way around,
 * instead of stretched looking.
 *
 * The vector paint editor also prefers to normalize the stroke width,
 * rather than keep track of transforms at the group level, as this
 * simplifies editing (e.g. stroke width 3 always means the same thickness)
 *
 * This function performs that normalization process, pushing transforms
 * on groups down to the leaf level and averaging out the stroke width
 * around the shapes. Note that this doens't just change stroke widths, it
 * changes path data and attributes throughout the SVG.
 *
 * @param svgTag The SVG dom object
 * @param windowRef The window to use. Need to pass in for
 *     tests to work, as they get angry at even the mention of window.
 * @param bboxForTesting The bounds to use. Need to pass in for
 *     tests only, because getBBox doesn't work in Node. This should
 *     be the bounds of the svgTag without including stroke width or transforms.
 * @return {void}
 */
const transformStrokeWidths = function (svgTag: Element, windowRef: Window, bboxForTesting?: BBox): void {
    const inherited = Matrix.identity();

    const applyTransforms = (
        element: Element,
        matrix: MatrixValue,
        strokeWidth: number | string,
        fill?: string,
        stroke?: string
    ): void => {
        if (_isContainerElement(element)) {
            // Push fills and stroke width down to leaves
            const ownStrokeWidth = element.getAttribute('stroke-width');
            if (ownStrokeWidth !== null) {
                strokeWidth = ownStrokeWidth;
            }
            const ownFill = element.getAttribute('fill');
            if (ownFill !== null) fill = ownFill;
            const ownStroke = element.getAttribute('stroke');
            if (ownStroke !== null) stroke = ownStroke;

            // If any child nodes don't take attributes, leave the attributes
            // at the parent level.
            for (let i = 0; i < element.childNodes.length; i++) {
                const child = element.childNodes[i];
                if (child) {
                    applyTransforms(
                        child as Element,
                        Matrix.compose(matrix, _parseTransform(element)),
                        strokeWidth,
                        fill,
                        stroke
                    );
                }
            }
            element.removeAttribute('transform');
            element.removeAttribute('stroke-width');
            element.removeAttribute('fill');
            element.removeAttribute('stroke');
        } else if (_isPathWithTransformAndStroke(element, strokeWidth)) {
            const ownStrokeWidth = element.getAttribute('stroke-width');
            if (ownStrokeWidth !== null) {
                strokeWidth = ownStrokeWidth;
            }
            const ownFill = element.getAttribute('fill');
            if (ownFill !== null) fill = ownFill;
            const ownStroke = element.getAttribute('stroke');
            if (ownStroke !== null) stroke = ownStroke;
            matrix = Matrix.compose(matrix, _parseTransform(element));
            if (Matrix.toString(matrix) === Matrix.toString(Matrix.identity())) {
                element.removeAttribute('transform');
                element.setAttribute('stroke-width', String(strokeWidth));
                if (fill) element.setAttribute('fill', fill);
                if (stroke) element.setAttribute('stroke', stroke);
                return;
            }

            // Transform gradient
            const fillGradientId = _parseUrl(fill ?? null, windowRef);
            const strokeGradientId = _parseUrl(stroke ?? null, windowRef);

            if (fillGradientId || strokeGradientId) {
                // Need path bounds to transform gradient
                const bbox = bboxForTesting || getPathBBox(element, windowRef);

                if (fillGradientId) {
                    const newFillRef = _createGradient(fillGradientId, svgTag as SVGSVGElement, bbox, matrix);
                    if (newFillRef) fill = newFillRef;
                }

                if (strokeGradientId) {
                    const newStrokeRef = _createGradient(strokeGradientId, svgTag as SVGSVGElement, bbox, matrix);
                    if (newStrokeRef) stroke = newStrokeRef;
                }
            }

            // Transform path data
            element.setAttribute('d', _transformPath(element.getAttribute('d') ?? '', matrix));
            element.removeAttribute('transform');

            // Transform stroke width
            const matrixScale = _getScaleFactor(matrix);
            element.setAttribute('stroke-width',
                String(_quadraticMean(matrixScale.x, matrixScale.y) * Number(strokeWidth)));
            if (fill) element.setAttribute('fill', fill);
            if (stroke) element.setAttribute('stroke', stroke);
        } else if (_isGraphicsElement(element)) {
            // Push stroke width, fill, and stroke down to leaves
            if (strokeWidth && !element.getAttribute('stroke-width')) {
                element.setAttribute('stroke-width', String(strokeWidth));
            }
            if (fill && !element.getAttribute('fill')) {
                element.setAttribute('fill', fill);
            }
            if (stroke && !element.getAttribute('stroke')) {
                element.setAttribute('stroke', stroke);
            }

            // Push transform down to leaves
            matrix = Matrix.compose(matrix, _parseTransform(element));
            if (Matrix.toString(matrix) === Matrix.toString(Matrix.identity())) {
                element.removeAttribute('transform');
            } else {
                element.setAttribute('transform', Matrix.toString(matrix));
            }
        }
    };
    applyTransforms(svgTag, inherited, 1 /* default SVG stroke width */);
};

export default transformStrokeWidths;
