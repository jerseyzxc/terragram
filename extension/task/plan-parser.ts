import {
  ConfigurationModuleCall,
  ConfigurationResourceContainer,
  DiagramGrouping,
  GraphEdge,
  PlanJson,
  PlanParseResult,
  PlanParserOptions,
  PlannedModule,
  ResourceAction,
  ResourceNode
} from './types';
import { getIconForType } from './icon-map';

type PlannedResourceInfo = {
  address: string;
  type: string;
  name: string;
  modulePath: string[];
  provider: string;
  values?: Record<string, unknown> | null;
  dependsOn: string[];
  resourceGroup: string;
  subscription?: string;
};

type ParserOptions = PlanParserOptions & {
  grouping: DiagramGrouping;
};

const MIN_TERRAFORM_VERSION = '1.5.0';
const MIN_FORMAT_VERSION = '1.1';
const UNKNOWN_GROUP = 'Unknown RG';

function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i += 1) {
    const av = pa[i] ?? 0;
    const bv = pb[i] ?? 0;
    if (av > bv) return 1;
    if (av < bv) return -1;
  }
  return 0;
}

function extractModulePath(address: string): string[] {
  const segments = address.split('.');
  const modules: string[] = [];
  for (let i = 0; i < segments.length; i += 1) {
    const part = segments[i];
    if (part === 'module') {
      const next = segments[i + 1];
      if (next) {
        modules.push(next);
        i += 1;
      }
    }
  }
  return modules;
}

function extractAzureMetadata(
  values?: Record<string, unknown> | null
): { resourceGroup: string; subscription?: string } {
  if (!values) {
    return { resourceGroup: UNKNOWN_GROUP };
  }

  let resourceGroup = UNKNOWN_GROUP;
  let subscription: string | undefined;

  if (typeof values.resource_group_name === 'string' && values.resource_group_name) {
    resourceGroup = values.resource_group_name;
  }

  const idCandidate = (values.id ?? values.resource_id) as string | undefined;
  if (typeof idCandidate === 'string') {
    const rgMatch = idCandidate.match(/resourceGroups\/([^\/]+)/i);
    if (rgMatch) {
      resourceGroup = rgMatch[1];
    }
    const subMatch = idCandidate.match(/subscriptions\/([^\/]+)/i);
    if (subMatch) {
      subscription = subMatch[1];
    }
  }

  return { resourceGroup, subscription };
}

function classifyAction(actions: string[]): ResourceAction {
  const normalized = actions.map((a) => a.toLowerCase());
  if (normalized.includes('delete') && normalized.includes('create')) {
    return 'replace';
  }
  if (normalized.includes('delete')) {
    return 'delete';
  }
  if (normalized.includes('create')) {
    return 'create';
  }
  if (normalized.includes('update')) {
    return 'update';
  }
  if (normalized.includes('no-op')) {
    return 'unchanged';
  }
  if (normalized.includes('read')) {
    return 'read';
  }
  return 'no-op';
}

function shallowChangeCount(
  before?: Record<string, unknown> | null,
  after?: Record<string, unknown> | null
): number {
  if (!before && !after) {
    return 0;
  }
  const beforeKeys = new Set(Object.keys(before ?? {}));
  const afterKeys = new Set(Object.keys(after ?? {}));
  const keys = new Set([...beforeKeys, ...afterKeys]);
  let changed = 0;
  keys.forEach((key) => {
    const beforeVal = (before ?? {})[key];
    const afterVal = (after ?? {})[key];
    if (JSON.stringify(beforeVal) !== JSON.stringify(afterVal)) {
      changed += 1;
    }
  });
  return changed;
}

function normaliseAddress(address: string): string {
  return address.replace(/^root_module\./, '');
}

function addDependency(
  map: Map<string, Set<string>>,
  from: string,
  dependency: string
): void {
  const key = normaliseAddress(from);
  const dep = normaliseAddress(dependency);
  if (!map.has(key)) {
    map.set(key, new Set());
  }
  map.get(key)!.add(dep);
}

function traverseConfiguration(
  container: ConfigurationResourceContainer | undefined,
  dependencyMap: Map<string, Set<string>>
): void {
  if (!container) return;

  (container.resources ?? []).forEach((resource) => {
    const refs = resource.expressions?.depends_on?.references ?? [];
    refs.forEach((ref) => addDependency(dependencyMap, resource.address, ref));
  });

  (container.module_calls ?? []).forEach((call: ConfigurationModuleCall) => {
    traverseConfiguration(call.module, dependencyMap);
  });
}

function traversePlannedModule(
  module: PlannedModule | undefined,
  resourceMap: Map<string, PlannedResourceInfo>,
  dependencyMap: Map<string, Set<string>>
): void {
  if (!module) return;
  (module.resources ?? []).forEach((resource) => {
    const address = normaliseAddress(resource.address);
    const modulePath = extractModulePath(address);
    const provider = resource.provider_name ?? 'registry.terraform.io/hashicorp/azurerm';
    const { resourceGroup, subscription } = extractAzureMetadata(resource.values);
    const depends = resource.depends_on?.map(normaliseAddress) ?? [];

    resourceMap.set(address, {
      address,
      type: resource.type,
      name: resource.name,
      modulePath,
      provider,
      values: resource.values,
      dependsOn: depends,
      resourceGroup,
      subscription
    });

    depends.forEach((dep) => addDependency(dependencyMap, address, dep));
  });

  (module.child_modules ?? []).forEach((child) => {
    traversePlannedModule(child, resourceMap, dependencyMap);
  });
}

type BuildResult = {
  nodes: ResourceNode[];
  dependencyMap: Map<string, Set<string>>;
  planned: Map<string, PlannedResourceInfo>;
  moved: { from: string; to: string }[];
  truncated: boolean;
  maxNodes: number;
};

function applyGrouping(resource: PlannedResourceInfo, grouping: DiagramGrouping): string {
  if (grouping === 'resourceGroup') {
    return resource.resourceGroup || UNKNOWN_GROUP;
  }
  if (grouping === 'subscription') {
    return resource.subscription ?? 'Unknown Subscription';
  }
  return resource.modulePath.join(' / ') || 'root';
}

function buildNodes(
  plan: PlanJson,
  options: ParserOptions
): BuildResult {
  const resourceMap = new Map<string, PlannedResourceInfo>();
  const dependencyMap = new Map<string, Set<string>>();
  traversePlannedModule(plan.planned_values?.root_module, resourceMap, dependencyMap);
  traverseConfiguration(plan.configuration?.root_module, dependencyMap);

  const nodes: ResourceNode[] = [];
  const includedAddresses = new Set<string>();
  const changedAddresses = new Set<string>();

  (plan.resource_changes ?? []).forEach((block) => {
    if (!block.provider_name || !block.provider_name.includes('azurerm')) {
      return;
    }
    const address = normaliseAddress(block.address);
    const action = classifyAction(block.change.actions);
    const info = resourceMap.get(address);
    const inferredValues = block.change.after ?? block.change.before ?? info?.values;
    const { resourceGroup, subscription } = extractAzureMetadata(
      inferredValues as Record<string, unknown> | undefined
    );
    const modulePath = extractModulePath(address);
    const depends = Array.from(dependencyMap.get(address) ?? []);
    const icon = getIconForType(block.type);
    const changeCount = shallowChangeCount(block.change.before, block.change.after);
    const group = applyGrouping(
      info ?? {
        address,
        name: block.name,
        type: block.type,
        modulePath,
        provider: block.provider_name ?? 'registry.terraform.io/hashicorp/azurerm',
        values: inferredValues ?? undefined,
        dependsOn: depends,
        resourceGroup,
        subscription
      },
      options.grouping
    );

    const node: ResourceNode = {
      address,
      type: block.type,
      name: block.name,
      modulePath,
      provider: block.provider_name ?? 'registry.terraform.io/hashicorp/azurerm',
      action,
      changeActions: block.change.actions,
      group,
      subscription,
      displayName: `${block.type}.${block.name}`,
      dependsOn: depends,
      referencedBy: [],
      iconKey: icon.iconKey,
      isContext: false,
      changeCount
    };

    nodes.push(node);
    includedAddresses.add(address);
    changedAddresses.add(address);
  });

  const moved = (plan.moved_resources ?? []).map((entry) => ({
    from: normaliseAddress(entry.source),
    to: normaliseAddress(entry.destination)
  }));

  const contextAddresses = new Set<string>();
  if (options.includeContext) {
    changedAddresses.forEach((address) => {
      const deps = dependencyMap.get(address);
      deps?.forEach((dep) => contextAddresses.add(dep));
    });

    dependencyMap.forEach((deps, source) => {
      deps.forEach((dep) => {
        if (changedAddresses.has(dep)) {
          contextAddresses.add(source);
        }
      });
    });
  }

  contextAddresses.forEach((address) => {
    if (includedAddresses.has(address)) return;
    const info = resourceMap.get(address);
    if (!info) return;
    const icon = getIconForType(info.type);
    const group = applyGrouping(info, options.grouping);
    const node: ResourceNode = {
      address,
      type: info.type,
      name: info.name,
      modulePath: info.modulePath,
      provider: info.provider,
      action: 'unchanged',
      changeActions: ['no-op'],
      group,
      subscription: info.subscription,
      displayName: `${info.type}.${info.name}`,
      dependsOn: Array.from(dependencyMap.get(address) ?? []),
      referencedBy: [],
      iconKey: icon.iconKey,
      isContext: true,
      changeCount: 0
    };
    nodes.push(node);
    includedAddresses.add(address);
  });

  const truncated = enforceLimits(nodes, dependencyMap, options.maxNodes);

  populateReverseDependencies(nodes, dependencyMap);

  return {
    nodes,
    dependencyMap,
    planned: resourceMap,
    moved,
    truncated,
    maxNodes: options.maxNodes
  };
}

function enforceLimits(
  nodes: ResourceNode[],
  dependencyMap: Map<string, Set<string>>,
  maxNodes: number
): boolean {
  if (nodes.length <= maxNodes) {
    return false;
  }

  const context = nodes.filter((node) => node.isContext);
  const changed = nodes.filter((node) => !node.isContext);

  let truncated = false;

  if (context.length > 0) {
    const remaining = maxNodes - changed.length;
    if (remaining < 0) {
      truncated = true;
      nodes.length = 0;
      nodes.push(...changed.slice(0, maxNodes));
      return true;
    }
    truncated = context.length > remaining;
    const keep = context.slice(0, remaining);
    nodes.length = 0;
    nodes.push(...changed, ...keep);
  }

  if (nodes.length <= maxNodes) {
    return truncated;
  }

  // Still too many nodes - trim by lowest degree
  nodes.sort((a, b) => degreeOf(b, dependencyMap) - degreeOf(a, dependencyMap));
  const finalNodes = nodes.slice(0, maxNodes);
  nodes.length = 0;
  nodes.push(...finalNodes);
  return true;
}

function degreeOf(node: ResourceNode, dependencyMap: Map<string, Set<string>>): number {
  const deps = dependencyMap.get(node.address)?.size ?? 0;
  const reverse = Array.from(dependencyMap.entries()).filter(([, depSet]) => depSet.has(node.address));
  return deps + reverse.length;
}

function populateReverseDependencies(
  nodes: ResourceNode[],
  dependencyMap: Map<string, Set<string>>
): void {
  const addressToNode = new Map(nodes.map((node) => [node.address, node] as const));
  dependencyMap.forEach((deps, source) => {
    deps.forEach((dep) => {
      const sourceNode = addressToNode.get(source);
      const targetNode = addressToNode.get(dep);
      if (!sourceNode) return;
      if (targetNode) {
        targetNode.referencedBy.push(source);
      }
    });
  });
}

export function parsePlan(
  plan: PlanJson,
  options: ParserOptions
): PlanParseResult {
  if (!plan.format_version) {
    throw new Error('Plan JSON missing format_version.');
  }
  if (!plan.terraform_version) {
    throw new Error('Plan JSON missing terraform_version.');
  }
  if (compareVersions(plan.format_version, MIN_FORMAT_VERSION) < 0) {
    throw new Error(`Unsupported format_version ${plan.format_version}. Expected >= ${MIN_FORMAT_VERSION}.`);
  }
  if (compareVersions(plan.terraform_version, MIN_TERRAFORM_VERSION) < 0) {
    throw new Error(
      `Terraform version ${plan.terraform_version} is not supported. Minimum version is ${MIN_TERRAFORM_VERSION}.`
    );
  }

  const build = buildNodes(plan, options);

  const edges = buildEdges(build.nodes, build.dependencyMap, build.moved);

  return {
    nodes: build.nodes,
    edges,
    metadata: {
      formatVersion: plan.format_version,
      terraformVersion: plan.terraform_version
    },
    moved: build.moved,
    truncated: build.truncated,
    maxNodes: options.maxNodes
  };
}

function buildEdges(
  nodes: ResourceNode[],
  dependencyMap: Map<string, Set<string>>,
  moved: { from: string; to: string }[]
) : GraphEdge[] {
  const edges: GraphEdge[] = [];
  const nodeSet = new Set(nodes.map((node) => node.address));
  dependencyMap.forEach((deps, source) => {
    if (!nodeSet.has(source)) return;
    deps.forEach((dep) => {
      if (!nodeSet.has(dep)) return;
      edges.push({ from: source, to: dep });
    });
  });

  moved.forEach((move) => {
    if (nodeSet.has(move.from) || nodeSet.has(move.to)) {
      edges.push({
        from: move.from,
        to: move.to,
        label: 'moved',
        style: 'stroke:#2563EB,stroke-width:2,stroke-dasharray:4 2'
      });
    }
  });

  return edges;
}
