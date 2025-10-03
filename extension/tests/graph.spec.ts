import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildMermaid } from '../task/graph-builder';
import { parsePlan } from '../task/plan-parser';
import { PlanJson } from '../task/types';

describe('graph builder', () => {
  function load(name: string): PlanJson {
    const content = readFileSync(join(__dirname, '..', 'samples', name), 'utf8');
    return JSON.parse(content) as PlanJson;
  }

  it('renders grouped nodes with legend', () => {
    const plan = load('changes-only.json');
    const parsed = parsePlan(plan, { includeContext: true, maxNodes: 50, grouping: 'resourceGroup' });
    const diagram = buildMermaid(parsed, { grouping: 'resourceGroup', collapseModules: true, theme: 'dark' });
    expect(diagram.mermaid).toContain('flowchart TB');
    expect(diagram.mermaid).toContain('subgraph "rg-app-eu"');
    expect(diagram.mermaid).toContain('Legend');
  });
});
