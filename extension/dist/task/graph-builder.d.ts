import { DiagramBuildResult, DiagramGrouping, PlanParseResult } from './types';
type GraphBuilderOptions = {
    grouping: DiagramGrouping;
    collapseModules: boolean;
    theme: 'light' | 'dark';
};
export declare function buildMermaid(plan: PlanParseResult, options: GraphBuilderOptions): DiagramBuildResult;
export {};
