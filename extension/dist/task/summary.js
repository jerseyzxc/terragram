"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.writeSummary = writeSummary;
const fs_extra_1 = require("fs-extra");
const node_path_1 = require("node:path");
const ACTION_ORDER = [
    'create',
    'update',
    'replace',
    'delete',
    'read',
    'move',
    'unchanged',
    'no-op'
];
async function writeSummary(plan, outputDir) {
    const summary = calculateSummary(plan);
    await (0, fs_extra_1.mkdirp)(outputDir);
    const summaryPath = (0, node_path_1.join)(outputDir, 'summary.json');
    await (0, fs_extra_1.writeFile)(summaryPath, JSON.stringify(summary, null, 2), 'utf8');
    const markdown = buildMarkdown(summary);
    const markdownPath = (0, node_path_1.join)(outputDir, 'summary.md');
    await (0, fs_extra_1.writeFile)(markdownPath, markdown, 'utf8');
    return { summary, markdown };
}
function calculateSummary(plan) {
    const totals = createActionRecord();
    const byType = {};
    const byGroup = {};
    plan.nodes.forEach((node) => {
        const action = node.action;
        increment(totals, action);
        if (!byType[node.type]) {
            byType[node.type] = {};
        }
        increment(byType[node.type], action);
        if (!byGroup[node.group]) {
            byGroup[node.group] = {};
        }
        increment(byGroup[node.group], action);
    });
    return {
        totals,
        byType,
        byResourceGroup: byGroup,
        moved: plan.moved,
        limits: {
            maxNodes: plan.maxNodes,
            truncated: plan.truncated
        },
        version: plan.metadata
    };
}
function createActionRecord() {
    const record = {};
    ACTION_ORDER.forEach((action) => {
        record[action] = 0;
    });
    return record;
}
function increment(bucket, action) {
    bucket[action] = (bucket[action] ?? 0) + 1;
}
function buildMarkdown(summary) {
    const lines = [];
    lines.push('# Terraform Plan Diagram Summary');
    lines.push('');
    lines.push('| Action | Count |');
    lines.push('| --- | ---: |');
    ACTION_ORDER.forEach((action) => {
        const count = summary.totals[action];
        if (count === undefined)
            return;
        lines.push(`| ${action} | ${count} |`);
    });
    lines.push('');
    lines.push('## By Resource Group');
    lines.push('');
    lines.push('| Resource Group | Create | Update | Replace | Delete | Unchanged |');
    lines.push('| --- | ---: | ---: | ---: | ---: | ---: |');
    Object.entries(summary.byResourceGroup).forEach(([group, counts]) => {
        lines.push(`| ${group} | ${counts.create ?? 0} | ${counts.update ?? 0} | ${counts.replace ?? 0} | ${counts.delete ?? 0} | ${counts.unchanged ?? 0} |`);
    });
    if (summary.moved.length > 0) {
        lines.push('');
        lines.push('## Moved Resources');
        summary.moved.forEach((move) => {
            lines.push(`- ${move.from} → ${move.to}`);
        });
    }
    if (summary.limits.truncated) {
        lines.push('');
        lines.push(`> Diagram truncated to ${summary.limits.maxNodes} nodes to respect maxNodes limit.`);
    }
    return lines.join('\n');
}
//# sourceMappingURL=summary.js.map