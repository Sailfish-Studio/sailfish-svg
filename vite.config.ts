import {defineConfig} from 'vite';

// 库构建：GUI / render / vm 可以直接消费 TS 源码（package.json 的 main 指向
// src/index.ts），这里的 build 产物供仍需要单文件 bundle 的消费方使用。
export default defineConfig({
    build: {
        lib: {
            entry: 'src/index.ts',
            formats: ['es', 'cjs'],
            fileName: (format) => 'svg.' + (format === 'es' ? 'mjs' : 'cjs')
        },
        rollupOptions: {
            output: {
                // CJS 消费方（require(...).BitmapAdapter）依赖具名导出；
                // 显式声明避免 mixed exports 警告带来的互操作歧义。
                exports: 'named'
            },
            // 依赖全部 external，交给消费方解析。
            external: [
                '@sailfish/nanolog',
                '@sailfish/fonts',
                'base64-js',
                'dompurify',
                'transformation-matrix'
            ]
        }
    }
});
