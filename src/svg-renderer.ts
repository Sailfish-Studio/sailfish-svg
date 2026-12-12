import loadSvgString from './load-svg-string.ts';
import serializeSvgToString from './serialize-svg-to-string.ts';

/** Measured SVG "viewbox". */
export interface SvgMeasurements {
    x: number;
    y: number;
    width: number;
    height: number;
}

/**
 * Main quirks-mode SVG rendering code.
 * @deprecated Call into individual methods exported from this library instead.
 */
class SvgRenderer {
    /**
     * The canvas that this SVG renderer will render to.
     */
    private readonly _canvas: HTMLCanvasElement;
    private readonly _context: CanvasRenderingContext2D | null;

    /**
     * The measurement box of the currently loaded SVG.
     */
    private _measurements: SvgMeasurements = {x: 0, y: 0, width: 0, height: 0};

    /**
     * The `<img>` element with the contents of the currently loaded SVG.
     */
    private _cachedImage: HTMLImageElement | null = null;

    /** The currently loaded SVG DOM. */
    private _svgTag: SVGSVGElement | null = null;

    /**
     * True if this renderer's current SVG is loaded and can be rendered to the canvas.
     */
    loaded = false;

    /**
     * Create a quirks-mode SVG renderer for a particular canvas.
     * @param canvas An optional canvas element to draw to. If this is not provided, the renderer
     * will create a new canvas.
     */
    constructor (canvas?: HTMLCanvasElement) {
        this._canvas = canvas || document.createElement('canvas');
        this._context = this._canvas.getContext('2d');
    }

    /**
     * @returns this renderer's target canvas.
     */
    get canvas (): HTMLCanvasElement {
        return this._canvas;
    }

    /**
     * @return the natural size, in Scratch units, of this SVG.
     */
    get size (): number[] {
        return [this._measurements.width, this._measurements.height];
    }

    /**
     * @return the offset (upper left corner) of the SVG's view box.
     */
    get viewOffset (): number[] {
        return [this._measurements.x, this._measurements.y];
    }

    /**
     * Load an SVG string and normalize it. All the steps before drawing/measuring.
     * @param svgString String of SVG data to draw in quirks-mode.
     * @param fromVersion2 True if we should perform conversion from
     *     version 2 to version 3 svg.
     */
    loadString (svgString: string, fromVersion2?: boolean): void {
        // New svg string invalidates the cached image
        this._cachedImage = null;
        const svgTag = loadSvgString(svgString, fromVersion2);

        this._svgTag = svgTag;
        this._measurements = {
            width: svgTag.viewBox.baseVal.width,
            height: svgTag.viewBox.baseVal.height,
            x: svgTag.viewBox.baseVal.x,
            y: svgTag.viewBox.baseVal.y
        };
    }

    /**
     * Load an SVG string, normalize it, and prepare it for (synchronous) rendering.
     * @param svgString String of SVG data to draw in quirks-mode.
     * @param fromVersion2 True if we should perform conversion from version 2 to version 3 svg.
     * @param onFinish An optional callback to call when the SVG is loaded and can be rendered.
     */
    loadSVG (svgString: string, fromVersion2?: boolean, onFinish?: () => void): void {
        this.loadString(svgString, fromVersion2);
        this._createSVGImage(onFinish);
    }

    /**
     * Creates an <img> element for the currently loaded SVG string, then calls the callback once it's loaded.
     * @param onFinish An optional callback to call when the <img> has loaded.
     */
    _createSVGImage (onFinish?: () => void): void {
        if (this._cachedImage === null) this._cachedImage = new Image();
        const img = this._cachedImage;

        img.onload = (): void => {
            this.loaded = true;
            if (onFinish) onFinish();
        };
        const svgText = this.toString(true /* shouldInjectFonts */);
        img.src = `data:image/svg+xml;utf8,${encodeURIComponent(svgText)}`;
        this.loaded = false;
    }

    /**
     * Serialize the active SVG DOM to a string.
     * @param shouldInjectFonts True if fonts should be included in the SVG as
     *     base64 data.
     * @returns String representing current SVG data.
     * @deprecated Use the standalone `serializeSvgToString` export instead.
     */
    toString (shouldInjectFonts?: boolean): string {
        if (!this._svgTag) throw new Error('No SVG has been loaded');
        return serializeSvgToString(this._svgTag, shouldInjectFonts);
    }

    /**
     * Synchronously draw the loaded SVG to this renderer's `canvas`.
     * @param scale Optionally, also scale the image by this factor.
     */
    draw (scale?: number): void {
        if (!this.loaded) throw new Error('SVG image has not finished loading');
        this._drawFromImage(scale);
    }

    /**
     * Draw to the canvas from a loaded image element.
     * @param scale Optionally, also scale the image by this factor.
     **/
    _drawFromImage (scale?: number): void {
        if (this._cachedImage === null || this._context === null) return;

        const ratio = Number.isFinite(scale) ? scale as number : 1;
        const bbox = this._measurements;
        this._canvas.width = bbox.width * ratio;
        this._canvas.height = bbox.height * ratio;
        // Even if the canvas at the current scale has a nonzero size, the image's dimensions are floored pre-scaling.
        // e.g. if an image has a width of 0.4 and is being rendered at 3x scale, the canvas will have a width of 1, but
        // the image's width will be rounded down to 0 on some browsers (Firefox) prior to being drawn at that scale.
        if (
            this._canvas.width <= 0 ||
            this._canvas.height <= 0 ||
            this._cachedImage.naturalWidth <= 0 ||
            this._cachedImage.naturalHeight <= 0
        ) return;
        this._context.clearRect(0, 0, this._canvas.width, this._canvas.height);
        this._context.setTransform(ratio, 0, 0, ratio, 0, 0);
        this._context.drawImage(this._cachedImage, 0, 0);
    }
}

export default SvgRenderer;
