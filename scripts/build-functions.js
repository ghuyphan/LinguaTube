const esbuild = require('esbuild');
const fs = require('fs');
const path = require('path');

// Find all JS files in a directory (recursive)
function findJsFiles(dir) {
    const entries = [];
    if (!fs.existsSync(dir)) return entries;

    const items = fs.readdirSync(dir, { withFileTypes: true });
    for (const item of items) {
        const fullPath = path.join(dir, item.name);
        if (item.isDirectory() && item.name !== 'node_modules') {
            entries.push(...findJsFiles(fullPath));
        } else if (item.name.endsWith('.js')) {
            entries.push(fullPath);
        }
    }
    return entries;
}

async function build() {
    const srcDir = 'functions-src';
    const outDir = 'functions';

    if (!fs.existsSync(srcDir)) {
        console.error('Error: functions-src/ directory not found');
        process.exit(1);
    }

    // Clean output
    if (fs.existsSync(outDir)) {
        fs.rmSync(outDir, { recursive: true });
    }
    fs.mkdirSync(outDir);

    // In Cloudflare Pages Functions, every file in functions/ is treated as a public HTTP route.
    // Bundle route handlers (in api/) plus the root _middleware.js for dynamic OG link previews.
    // Internal modules (data, middlewares, providers, services, utils) are bundled into entry points by esbuild.
    const routeDirs = ['api'];
    const rootMiddleware = path.join(srcDir, '_middleware.js');
    const entryPoints = [
        ...(fs.existsSync(rootMiddleware) ? [rootMiddleware] : []),
        ...routeDirs.flatMap(dir => findJsFiles(path.join(srcDir, dir))),
    ];
    console.log(`Bundling ${entryPoints.length} route functions (skipping internal modules)...\n`);

    const results = await Promise.all(
        entryPoints.map(async entry => {
            const outfile = entry.replace(srcDir, outDir);
            fs.mkdirSync(path.dirname(outfile), { recursive: true });

            try {
                await esbuild.build({
                    entryPoints: [entry],
                    bundle: true,
                    format: 'esm',
                    platform: 'browser',
                    target: 'es2022',
                    outfile,
                    minify: true,
                    conditions: ['worker', 'browser', 'import', 'default'],
                    mainFields: ['browser', 'module', 'main'],
                });
                console.log(`✓ ${entry.replace(srcDir + '/', '')}`);
                return { success: true };
            } catch (e) {
                console.error(`✗ ${entry}: ${e.message}`);
                return { success: false, error: e };
            }
        })
    );

    const success = results.filter(r => r.success).length;
    const failed = results.filter(r => !r.success).length;

    console.log(`\n${success} succeeded, ${failed} failed`);
    if (failed > 0) process.exit(1);
}

build().catch(e => {
    console.error(e);
    process.exit(1);
});
