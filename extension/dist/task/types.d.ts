import { Readable } from 'node:stream';
export type PlanJson = {
    format_version: string;
    terraform_version: string;
    planned_values?: {
        root_module?: PlannedModule;
    };
    resource_changes?: ResourceChangeBlock[];
    configuration?: ConfigurationModule;
    moved_resources?: MovedResource[];
};
export type MovedResource = {
    source: string;
    destination: string;
};
export type PlannedModule = {
    address?: string;
    resources?: PlannedResource[];
    child_modules?: PlannedModule[];
};
export type PlannedResource = {
    address: string;
    type: string;
    name: string;
    index?: number | string;
    provider_name?: string;
    values?: Record<string, unknown>;
    depends_on?: string[];
};
export type ResourceChangeBlock = {
    address: string;
    module_address?: string;
    mode?: string;
    type: string;
    name: string;
    index?: number | string;
    provider_name?: string;
    change: {
        actions: string[];
        before?: Record<string, unknown> | null;
        after?: Record<string, unknown> | null;
        before_sensitive?: Record<string, unknown> | null;
        after_sensitive?: Record<string, unknown> | null;
        after_unknown?: Record<string, unknown> | null;
        replace_paths?: string[][];
    };
    deposed?: string[];
};
export type ConfigurationModule = {
    address?: string;
    root_module?: ConfigurationResourceContainer;
    module_calls?: ConfigurationModuleCall[];
};
export type ConfigurationModuleCall = {
    name: string;
    source?: string;
    module: ConfigurationResourceContainer;
};
export type ConfigurationResourceContainer = {
    resources?: ConfigurationResource[];
    module_calls?: ConfigurationModuleCall[];
};
export type ConfigurationResource = {
    address: string;
    mode?: string;
    type: string;
    name: string;
    provider_config_key?: string;
    expressions?: {
        depends_on?: {
            references?: string[];
        };
    };
};
export type ResourceAction = 'create' | 'update' | 'delete' | 'replace' | 'move' | 'no-op' | 'read' | 'unchanged';
export type ResourceNode = {
    address: string;
    type: string;
    name: string;
    modulePath: string[];
    provider: string;
    action: ResourceAction;
    changeActions: string[];
    group: string;
    subscription?: string;
    displayName: string;
    dependsOn: string[];
    referencedBy: string[];
    iconKey: string;
    isContext: boolean;
    changeCount: number;
};
export type GraphEdge = {
    from: string;
    to: string;
    label?: string;
    style?: string;
};
export type PlanParseMetadata = {
    formatVersion: string;
    terraformVersion: string;
};
export type PlanParseResult = {
    nodes: ResourceNode[];
    edges: GraphEdge[];
    metadata: PlanParseMetadata;
    moved: {
        from: string;
        to: string;
    }[];
    truncated: boolean;
    maxNodes: number;
};
export type DiagramGrouping = 'resourceGroup' | 'module' | 'subscription';
export type RenderOptions = {
    outputDir: string;
    renderSvg: boolean;
    renderPng: boolean;
    renderMermaid: boolean;
    theme: 'light' | 'dark';
    mermaidConfigPath?: string;
};
export type PlanParserOptions = {
    includeContext: boolean;
    maxNodes: number;
};
export interface ExecutionContext {
    cwd: string;
    stdout: Readable;
    stderr: Readable;
}
export type SummaryCounts = {
    totals: Record<ResourceAction, number>;
    byType: Record<string, Partial<Record<ResourceAction, number>>>;
    byResourceGroup: Record<string, Partial<Record<ResourceAction, number>>>;
    moved: {
        from: string;
        to: string;
    }[];
    limits: {
        maxNodes: number;
        truncated: boolean;
    };
    version: PlanParseMetadata;
};
export type SummaryArtifacts = {
    summary: SummaryCounts;
    markdown: string;
};
export type DiagramBuildResult = {
    mermaid: string;
    nodeCount: number;
    truncated: boolean;
};
