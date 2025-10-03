import { DiagramGrouping, PlanJson, PlanParseResult, PlanParserOptions } from './types';
type ParserOptions = PlanParserOptions & {
    grouping: DiagramGrouping;
};
export declare function parsePlan(plan: PlanJson, options: ParserOptions): PlanParseResult;
export {};
