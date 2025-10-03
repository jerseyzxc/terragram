import { RenderOptions } from './types';
type RenderResult = {
    mermaidPath: string;
    svgPath?: string;
    pngPath?: string;
    errors: string[];
};
export declare function renderOutputs(mermaid: string, options: RenderOptions): Promise<RenderResult>;
export {};
