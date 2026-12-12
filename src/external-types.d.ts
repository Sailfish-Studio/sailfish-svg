/**
 * Ambient declarations for dependencies that ship no TypeScript types.
 *
 * Both packages are GitHub dependencies (`github:Sailfish-Studio/...`) and are
 * still plain JavaScript at the pinned revisions, so the shape they expose is
 * declared here rather than cast away at every call site.
 */

declare module '@sailfish/nanolog' {
    export type LogMethod = (...args: unknown[]) => void;

    export interface Logger {
        (childNamespace: string): Logger;
        debug: LogMethod;
        log: LogMethod;
        info: LogMethod;
        warn: LogMethod;
        warning: LogMethod;
        error: LogMethod;
    }

    export interface CreateLog {
        (namespace?: string): Logger;
        /** @deprecated does nothing */
        enable: () => void;
        /** @deprecated does nothing */
        disable: () => void;
    }

    const createLog: CreateLog;
    export default createLog;
}

declare module '@sailfish/fonts' {
    /** Map of font family name to an `@font-face` / data-URI CSS snippet. */
    export type FontCss = Readonly<Record<string, string>>;

    const getFonts: () => FontCss;
    export default getFonts;
}
