import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parsePlan } from '../task/plan-parser';
import { PlanJson } from '../task/types';

describe('plan parser', () => {
  function loadFixture(name: string): PlanJson {
    const content = readFileSync(join(__dirname, '..', 'samples', name), 'utf8');
    return JSON.parse(content) as PlanJson;
  }

  it('classifies create actions and dependencies', () => {
    const plan = loadFixture('changes-only.json');
    const result = parsePlan(plan, { includeContext: true, maxNodes: 50, grouping: 'resourceGroup' });
    expect(result.nodes.length).toBeGreaterThanOrEqual(2);
    const storage = result.nodes.find((node) => node.type === 'azurerm_storage_account');
    expect(storage).toBeDefined();
    expect(storage?.action).toBe('create');
    expect(storage?.dependsOn).toContain('azurerm_resource_group.rg');
    expect(result.metadata.terraformVersion).toBe('1.5.7');
  });

  it('classifies updates and replaces', () => {
    const plan = loadFixture('updates-and-replaces.json');
    const result = parsePlan(plan, { includeContext: true, maxNodes: 50, grouping: 'resourceGroup' });
    const vm = result.nodes.find((node) => node.type === 'azurerm_linux_virtual_machine');
    const nic = result.nodes.find((node) => node.type === 'azurerm_network_interface');
    expect(vm?.action).toBe('replace');
    expect(nic?.action).toBe('update');
  });

  it('raises when format version unsupported', () => {
    const plan = loadFixture('bad-plan.json');
    expect(() => parsePlan(plan, { includeContext: true, maxNodes: 10, grouping: 'resourceGroup' })).toThrow(
      /Unsupported format_version/
    );
  });
});
