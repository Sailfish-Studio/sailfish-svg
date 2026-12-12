import SVGRenderer from './svg-renderer';
import BitmapAdapter from './bitmap-adapter';
import inlineSvgFonts from './font-inliner';
import loadSvgString from './load-svg-string';
import sanitizeSvg from './sanitize-svg';
import serializeSvgToString from './serialize-svg-to-string';
import SvgElement from './svg-element';
import convertFonts from './font-converter';
import fixForVanilla from './tw-fix-for-vanilla';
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
