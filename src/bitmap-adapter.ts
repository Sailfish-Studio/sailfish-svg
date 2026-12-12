import {fromByteArray} from 'base64-js';

/** Callback used by {@link BitmapAdapter.convertResolution1Bitmap}. */
export type BitmapCallback = (error: string | null, dataURI?: string) => void;

/** Width/height pair returned by {@link BitmapAdapter.getResizedWidthHeight}. */
export interface ResizedWidthHeight {
    width: number;
    height: number;
}

/**
 * Adapts Scratch 2.0 bitmaps for use in scratch 3.0
 */
class BitmapAdapter {
    private readonly _makeImage: () => HTMLImageElement;
    private readonly _makeCanvas: () => HTMLCanvasElement;
    stageWidth: number;
    stageHeight: number;

    /**
     * @param makeImage HTML image constructor. Tests can provide this.
     * @param makeCanvas HTML canvas constructor. Tests can provide this.
     */
    constructor (makeImage?: () => HTMLImageElement, makeCanvas?: () => HTMLCanvasElement) {
        this._makeImage = makeImage ? makeImage : () => new Image();
        this._makeCanvas = makeCanvas ? makeCanvas : () => document.createElement('canvas');
        this.stageWidth = 480;
        this.stageHeight = 360;
    }

    setStageSize (width: number, height: number): void {
        this.stageWidth = width;
        this.stageHeight = height;
    }

    private _get2dContext (canvas: HTMLCanvasElement): CanvasRenderingContext2D {
        const context = canvas.getContext('2d');
        if (!context) {
            throw new Error('Could not get 2d context');
        }
        return context;
    }

    /**
     * Return a canvas with the resized version of the given image, done using nearest-neighbor interpolation
     * @param image The image to resize
     * @param newWidth The desired post-resize width of the image
     * @param newHeight The desired post-resize height of the image
     * @returns A canvas with the resized image drawn on it.
     */
    resize (image: CanvasImageSource & {width: number; height: number}, newWidth: number, newHeight: number): HTMLCanvasElement {
        // We want to always resize using nearest-neighbor interpolation. However, canvas implementations are free to
        // use linear interpolation (or other "smooth" interpolation methods) when downscaling:
        // https://bugzilla.mozilla.org/show_bug.cgi?id=1360415
        // It seems we can get around this by resizing in two steps: first width, then height. This will always result
        // in nearest-neighbor interpolation, even when downscaling.
        const stretchWidthCanvas = this._makeCanvas();
        stretchWidthCanvas.width = newWidth;
        stretchWidthCanvas.height = image.height;
        let context = this._get2dContext(stretchWidthCanvas);
        context.imageSmoothingEnabled = false;
        context.drawImage(image, 0, 0, stretchWidthCanvas.width, stretchWidthCanvas.height);
        const stretchHeightCanvas = this._makeCanvas();
        stretchHeightCanvas.width = newWidth;
        stretchHeightCanvas.height = newHeight;
        context = this._get2dContext(stretchHeightCanvas);
        context.imageSmoothingEnabled = false;
        context.drawImage(stretchWidthCanvas, 0, 0, stretchHeightCanvas.width, stretchHeightCanvas.height);
        return stretchHeightCanvas;
    }

    /**
     * Scratch 2.0 had resolution 1 and 2 bitmaps. All bitmaps in Scratch 3.0 are equivalent
     * to resolution 2 bitmaps. Therefore, converting a resolution 1 bitmap means doubling
     * it in width and height.
     * @param dataURI Base 64 encoded image data of the bitmap
     * @param callback Node-style callback that returns updated dataURI if conversion succeeded
     */
    convertResolution1Bitmap (dataURI: string, callback: BitmapCallback): void {
        const image = this._makeImage();
        image.src = dataURI;
        image.onload = (): void => {
            callback(null, this.resize(image, image.width * 2, image.height * 2).toDataURL());
        };
        image.onerror = (): void => {
            callback('Image load failed');
        };
    }

    /**
     * Given width/height of an uploaded item, return width/height the image will be resized
     * to in Scratch 3.0
     * @param oldWidth original width
     * @param oldHeight original height
     * @return new width, new height
     */
    getResizedWidthHeight (oldWidth: number, oldHeight: number): ResizedWidthHeight {
        const STAGE_WIDTH = this.stageWidth;
        const STAGE_HEIGHT = this.stageHeight;
        const STAGE_RATIO = STAGE_WIDTH / STAGE_HEIGHT;

        // If both dimensions are smaller than or equal to corresponding stage dimension,
        // double both dimensions
        if ((oldWidth <= STAGE_WIDTH) && (oldHeight <= STAGE_HEIGHT)) {
            return {width: oldWidth * 2, height: oldHeight * 2};
        }

        // If neither dimension is larger than 2x corresponding stage dimension,
        // this is an in-between image, return it as is
        if ((oldWidth <= STAGE_WIDTH * 2) && (oldHeight <= STAGE_HEIGHT * 2)) {
            return {width: oldWidth, height: oldHeight};
        }

        const imageRatio = oldWidth / oldHeight;
        // Otherwise, figure out how to resize
        if (imageRatio >= STAGE_RATIO) {
            // Wide Image
            return {width: STAGE_WIDTH * 2, height: STAGE_WIDTH * 2 / imageRatio};
        }
        // In this case we have either:
        // - A wide image, but not with as big a ratio between width and height,
        // making it so that fitting the width to double stage size would leave
        // the height too big to fit in double the stage height
        // - A square image that's still larger than the double at least
        // one of the stage dimensions, so pick the smaller of the two dimensions (to fit)
        // - A tall image
        // In any of these cases, resize the image to fit the height to double the stage height
        return {width: STAGE_HEIGHT * 2 * imageRatio, height: STAGE_HEIGHT * 2};
    }

    /**
     * Given bitmap data, resize as necessary.
     * @param fileData Base 64 encoded image data of the bitmap
     * @param fileType The MIME type of this file
     * @returns Resolves to resized image data Uint8Array
     */
    importBitmap (fileData: ArrayBuffer | string, fileType: string): Promise<Uint8Array> {
        let dataURI: string;
        if (fileData instanceof ArrayBuffer) {
            dataURI = this.convertBinaryToDataURI(fileData, fileType);
        } else {
            dataURI = fileData;
        }
        return new Promise((resolve, reject) => {
            const image = this._makeImage();
            image.src = dataURI;
            image.onload = (): void => {
                const newSize = this.getResizedWidthHeight(image.width, image.height);
                const resizedDataURI = this.resize(image, newSize.width, newSize.height).toDataURL();
                resolve(this.convertDataURIToBinary(resizedDataURI));
            };
            image.onerror = (): void => {
                // TODO: reject with an Error (breaking API change!)
                reject('Image load failed');
            };
        });
    }

    // TODO consolidate with scratch-vm/src/util/base64-util.js
    // From https://gist.github.com/borismus/1032746
    convertDataURIToBinary (dataURI: string): Uint8Array {
        const BASE64_MARKER = ';base64,';
        const base64Index = dataURI.indexOf(BASE64_MARKER) + BASE64_MARKER.length;
        const base64 = dataURI.substring(base64Index);
        const raw = window.atob(base64);
        const rawLength = raw.length;
        const array = new Uint8Array(new ArrayBuffer(rawLength));

        for (let i = 0; i < rawLength; i++) {
            array[i] = raw.charCodeAt(i);
        }
        return array;
    }

    convertBinaryToDataURI (arrayBuffer: ArrayBuffer, contentType: string): string {
        return `data:${contentType};base64,${fromByteArray(new Uint8Array(arrayBuffer))}`;
    }
}

export default BitmapAdapter;
