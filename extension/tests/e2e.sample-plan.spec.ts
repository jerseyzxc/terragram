import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { buildMermaid } from '../task/graph-builder';
import { parsePlan } from '../task/plan-parser';
import { writeSummary } from '../task/summary';
import { PlanJson } from '../task/types';

describe('end-to-end plan processing', () => {
  it('produces diagram source and summary output', async () => {
    const content = readFileSync(join(__dirname, '..', 'samples', 'updates-and-replaces.json'), 'utf8');
    const plan = JSON.parse(content) as PlanJson;
    const parsed = parsePlan(plan, { includeContext: true, maxNodes: 100, grouping: 'resourceGroup' });
    const diagram = buildMermaid(parsed, { grouping: 'resourceGroup', collapseModules: true, theme: 'dark' });
    expect(diagram.mermaid.length).toBeGreaterThan(50);
    const dir = await mkdtemp(join(tmpdir(), 'tf-diagram-'));
    const summary = await writeSummary(parsed, dir);
    expect(summary.summary.totals.replace).toBeGreaterThanOrEqual(1);
    const file = await readFile(join(dir, 'summary.json'), 'utf8');
    expect(file).toContain('terraformVersion');
  });
});
