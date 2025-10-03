import { mkdirp, writeFile } from 'fs-extra';
import { join } from 'node:path';
import { PlanParseResult, ResourceAction, SummaryArtifacts, SummaryCounts } from './types';

const ACTION_ORDER: ResourceAction[] = [
  'create',
  'update',
  'replace',
  'delete',
  'read',
  'move',
  'unchanged',
  'no-op'
];

export async function writeSummary(
  plan: PlanParseResult,
  outputDir: string
): Promise<SummaryArtifacts> {
  const summary = calculateSummary(plan);
  await mkdirp(outputDir);
  const summaryPath = join(outputDir, 'summary.json');
  await writeFile(summaryPath, JSON.stringify(summary, null, 2), 'utf8');
  const markdown = buildMarkdown(summary);
  const markdownPath = join(outputDir, 'summary.md');
  await writeFile(markdownPath, markdown, 'utf8');
  return { summary, markdown };
}

function calculateSummary(plan: PlanParseResult): SummaryCounts {
  const totals = createActionRecord();
  const byType: Record<string, Partial<Record<ResourceAction, number>>> = {};
  const byGroup: Record<string, Partial<Record<ResourceAction, number>>> = {};

  plan.nodes.forEach((node) => {
    const action = node.action;
    increment(totals, action);
    if (!byType[node.type]) {
      byType[node.type] = {};
    }
    increment(byType[node.type]!, action);
    if (!byGroup[node.group]) {
      byGroup[node.group] = {};
    }
    increment(byGroup[node.group]!, action);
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

function createActionRecord(): Record<ResourceAction, number> {
  const record = {} as Record<ResourceAction, number>;
  ACTION_ORDER.forEach((action) => {
    record[action] = 0;
  });
  return record;
}

function increment(
  bucket: Partial<Record<ResourceAction, number>>,
  action: ResourceAction
): void {
  bucket[action] = (bucket[action] ?? 0) + 1;
}

function buildMarkdown(summary: SummaryCounts): string {
  const lines: string[] = [];
  lines.push('# Terraform Plan Diagram Summary');
  lines.push('');
  lines.push('| Action | Count |');
  lines.push('| --- | ---: |');
  ACTION_ORDER.forEach((action) => {
    const count = summary.totals[action];
    if (count === undefined) return;
    lines.push(`| ${action} | ${count} |`);
  });
  lines.push('');
  lines.push('## By Resource Group');
  lines.push('');
  lines.push('| Resource Group | Create | Update | Replace | Delete | Unchanged |');
  lines.push('| --- | ---: | ---: | ---: | ---: | ---: |');
  Object.entries(summary.byResourceGroup).forEach(([group, counts]) => {
    lines.push(
      `| ${group} | ${counts.create ?? 0} | ${counts.update ?? 0} | ${counts.replace ?? 0} | ${counts.delete ?? 0} | ${
        counts.unchanged ?? 0
      } |`
    );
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
    lines.push(
      `> Diagram truncated to ${summary.limits.maxNodes} nodes to respect maxNodes limit.`
    );
  }
  return lines.join('\n');
}
