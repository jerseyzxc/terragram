"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const tl = __importStar(require("azure-pipelines-task-lib/task"));
const promises_1 = require("node:fs/promises");
const node_path_1 = require("node:path");
const execa_1 = require("execa");
const graph_builder_1 = require("./graph-builder");
const plan_parser_1 = require("./plan-parser");
const renderer_1 = require("./renderer");
const summary_1 = require("./summary");
async function run() {
    try {
        const planPath = tl.getInput('planPath', true);
        const resolvedPlanPath = (0, node_path_1.resolve)(planPath);
        const isJson = tl.getBoolInput('isJson', false);
        const grouping = tl.getInput('grouping', false) || 'resourceGroup';
        const showUnchangedContext = tl.getBoolInput('showUnchangedContext', false);
        const failOnDestroy = tl.getBoolInput('failOnDestroy', false);
        const outputDir = tl.getInput('outputDir', false) || (0, node_path_1.resolve)(process.cwd(), 'tf-diagram');
        const theme = tl.getInput('theme', false) || 'dark';
        const collapseModules = tl.getBoolInput('collapseModules', false);
        const maxNodesInput = tl.getInput('maxNodes', false);
        const maxNodes = maxNodesInput ? parseInt(maxNodesInput, 10) : 800;
        const terraformPath = tl.getInput('terraformPath', false) || 'terraform';
        const renderInput = tl.getInput('render', false) || 'svg,png';
        const renderSet = new Set(renderInput
            .split(',')
            .map((item) => item.trim().toLowerCase())
            .filter(Boolean));
        if (renderSet.size === 0) {
            renderSet.add('svg');
            renderSet.add('png');
        }
        const planJson = await loadPlan(terraformPath, resolvedPlanPath, isJson);
        const parseOptions = {
            includeContext: showUnchangedContext,
            maxNodes,
            grouping
        };
        const parsed = (0, plan_parser_1.parsePlan)(planJson, parseOptions);
        tl.debug(`Parsed ${parsed.nodes.length} nodes and ${parsed.edges.length} edges.`);
        const diagram = (0, graph_builder_1.buildMermaid)(parsed, {
            grouping,
            collapseModules,
            theme
        });
        const renderOptions = {
            outputDir,
            renderSvg: renderSet.has('svg'),
            renderPng: renderSet.has('png'),
            renderMermaid: true,
            theme
        };
        const renderResult = await (0, renderer_1.renderOutputs)(diagram.mermaid, renderOptions);
        renderResult.errors.forEach((err) => tl.warning(err));
        const summaryArtifacts = await (0, summary_1.writeSummary)(parsed, outputDir);
        if (renderResult.svgPath && renderSet.has('svg')) {
            tl.command('task.addattachment', { type: 'Distributedtask.Core.Summary', name: 'Terraform Plan Diagram' }, renderResult.svgPath);
        }
        else {
            tl.warning('SVG diagram unavailable, falling back to markdown summary.');
            tl.command('task.addattachment', { type: 'Distributedtask.Core.Summary', name: 'Terraform Plan Diagram (Markdown)' }, (0, node_path_1.resolve)(outputDir, 'summary.md'));
        }
        tl.command('artifact.upload', { artifactname: 'tf-diagram', containerfolder: 'tf-diagram' }, outputDir);
        const destroyCount = (summaryArtifacts.summary.totals.delete ?? 0) + (summaryArtifacts.summary.totals.replace ?? 0);
        if (failOnDestroy && destroyCount > 0) {
            tl.setResult(tl.TaskResult.Failed, `Destroy/Replace detected: delete=${summaryArtifacts.summary.totals.delete ?? 0}, replace=${summaryArtifacts.summary.totals.replace ?? 0}`);
            return;
        }
        tl.setResult(tl.TaskResult.Succeeded, 'Terraform Plan Diagram generated successfully.');
    }
    catch (error) {
        tl.setResult(tl.TaskResult.Failed, error.message);
    }
}
async function loadPlan(terraformPath, planPath, isJson) {
    if (isJson) {
        const content = await (0, promises_1.readFile)(planPath, 'utf8');
        return JSON.parse(content);
    }
    try {
        const { stdout } = await (0, execa_1.execa)(terraformPath, ['show', '-json', planPath], {
            cwd: (0, node_path_1.dirname)(planPath)
        });
        return JSON.parse(stdout);
    }
    catch (error) {
        throw new Error(`Failed to execute terraform show -json: ${error.message}`);
    }
}
run();
//# sourceMappingURL=index.js.map