import SVGRenderer from './svg-renderer.ts';
import BitmapAdapter from './bitmap-adapter.ts';
import inlineSvgFonts from './font-inliner.ts';
import loadSvgString from './load-svg-string.ts';
import sanitizeSvg from './sanitize-svg.ts';
import serializeSvgToString from './serialize-svg-to-string.ts';
import SvgElement from './svg-element.ts';
import convertFonts from './font-converter.ts';
import fixForVanilla from './tw-fix-for-vanilla.ts';
import DOMPurify from 'dompurify';

// 具名导出与默认导出并存：编辑器侧用具名导入，历史 CJS 调用方 require() 拿到的是
// 模块命名空间，解构 {loadSvgString, ...} 依然可用。
export {
    BitmapAdapter,
    convertFonts,
    inlineSvgFonts,
    loadSvgString,
    sanitizeSvg,
    serializeSvgToString,
    SvgElement,
    SVGRenderer,
    fixForVanilla,
    DOMPurify
};

export default {
    BitmapAdapter,
    convertFonts,
    inlineSvgFonts,
    loadSvgString,
    sanitizeSvg,
    serializeSvgToString,
    SvgElement,
    SVGRenderer,
    fixForVanilla,
    DOMPurify
};
