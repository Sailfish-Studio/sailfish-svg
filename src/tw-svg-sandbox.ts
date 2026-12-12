/** @type {HTMLIFrameElement|null} */
let iframe: HTMLIFrameElement | null = null;

/**
 * @returns Safe place to insert possibly dangerous SVG.
 */
const getSandbox = (): HTMLElement => {
    if (!iframe) {
        const sandboxIframe = document.createElement('iframe');
        iframe = sandboxIframe;
        sandboxIframe.className = 'scratch-svg-renderer-sandbox';

        // iframe must be same-origin so we can append elements into it directly.
        // By not including allow-scripts, the page itself won't be able to run anything, though
        // we can still access it.
        sandboxIframe.sandbox = 'allow-same-origin';

        // If iframe has display: none then Firefox and Chrome will stub certain SVG APIs. Using this alternative
        // approach to hiding the iframe ensures that it will behave more closely to how it would if the SVG was
        // in the regular DOM. (eg. getBBox() would always return 0x0)
        sandboxIframe.style.position = 'absolute';
        sandboxIframe.style.top = '-10000px';
        sandboxIframe.style.left = '-10000px';
        sandboxIframe.style.width = '0';
        sandboxIframe.style.height = '0';
        sandboxIframe.style.opacity = '0';
        sandboxIframe.style.visibility = 'hidden';
        sandboxIframe.style.pointerEvents = 'none';
        sandboxIframe.tabIndex = -1;
        sandboxIframe.ariaHidden = 'true';
        document.body.appendChild(sandboxIframe);

        if (!sandboxIframe.contentDocument) {
            sandboxIframe.parentNode?.removeChild(sandboxIframe);
            iframe = null;
            throw new Error('SVG renderer sandbox is not available in this context.');
        }

        // Use <meta> with a strict CSP so that the elements inside the iframe can't make any requests.
        // Code execution is already blocked by the sandbox attribute but it's also blocked here for an extra layer.
        // It would be better to use srcdoc instead of document.write(), but srcdoc would make us wait until the load
        // event so we would have to become async.
        sandboxIframe.contentDocument.open();
        sandboxIframe.contentDocument.write(`
        <!DOCTYPE html>
        <html>
            <head>
                <meta charset="utf-8">
                <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline' data:; font-src data:; img-src data:">
            </head>
            <body></body>
        </html>
        `);
        sandboxIframe.contentDocument.close();
    }

    const body = iframe.contentDocument?.body;
    if (!body) {
        throw new Error('SVG renderer sandbox is not available in this context.');
    }
    return body;
};

export default getSandbox;
