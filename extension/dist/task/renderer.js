"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.renderOutputs = renderOutputs;
const fs_extra_1 = require("fs-extra");
const node_path_1 = require("node:path");
const execa_1 = require("execa");
async function renderOutputs(mermaid, options) {
    await (0, fs_extra_1.mkdirp)(options.outputDir);
    const mermaidPath = (0, node_path_1.join)(options.outputDir, 'plan.mmd');
    await (0, fs_extra_1.writeFile)(mermaidPath, mermaid, 'utf8');
    const result = {
        mermaidPath,
        errors: []
    };
    const renders = [];
    if (options.renderSvg) {
        renders.push(renderMermaidCli(mermaidPath, (0, node_path_1.join)(options.outputDir, 'plan.svg'), 'svg', options, result.errors));
    }
    if (options.renderPng) {
        renders.push(renderMermaidCli(mermaidPath, (0, node_path_1.join)(options.outputDir, 'plan.png'), 'png', options, result.errors));
    }
    await Promise.all(renders);
    if (options.renderSvg) {
        result.svgPath = (0, node_path_1.join)(options.outputDir, 'plan.svg');
    }
    if (options.renderPng) {
        result.pngPath = (0, node_path_1.join)(options.outputDir, 'plan.png');
    }
    if (options.renderMermaid) {
        result.mermaidPath = mermaidPath;
    }
    return result;
}
async function renderMermaidCli(input, output, type, options, errors) {
    const args = ['-i', input, '-o', output, '--theme', options.theme, '--scale', '1'];
    if (type === 'png') {
        args.push('--pngFit');
    }
    if (!options.renderMermaid) {
        args.push('--quiet');
    }
    if (options.mermaidConfigPath) {
        args.push('--configFile', options.mermaidConfigPath);
    }
    try {
        await (0, execa_1.execa)('mmdc', args, { stdio: 'inherit' });
    }
    catch (err) {
        errors.push(`Failed to render ${type.toUpperCase()}: ${err.message}`);
    }
}
//# sourceMappingURL=renderer.js.map