import { mkdirp, writeFile } from 'fs-extra';
import { join } from 'node:path';
import { execa } from 'execa';
import { RenderOptions } from './types';

type RenderResult = {
  mermaidPath: string;
  svgPath?: string;
  pngPath?: string;
  errors: string[];
};

export async function renderOutputs(mermaid: string, options: RenderOptions): Promise<RenderResult> {
  await mkdirp(options.outputDir);
  const mermaidPath = join(options.outputDir, 'plan.mmd');
  await writeFile(mermaidPath, mermaid, 'utf8');

  const result: RenderResult = {
    mermaidPath,
    errors: []
  };

  const renders: Promise<void>[] = [];
  if (options.renderSvg) {
    renders.push(renderMermaidCli(mermaidPath, join(options.outputDir, 'plan.svg'), 'svg', options, result.errors));
  }
  if (options.renderPng) {
    renders.push(renderMermaidCli(mermaidPath, join(options.outputDir, 'plan.png'), 'png', options, result.errors));
  }
  await Promise.all(renders);

  if (options.renderSvg) {
    result.svgPath = join(options.outputDir, 'plan.svg');
  }
  if (options.renderPng) {
    result.pngPath = join(options.outputDir, 'plan.png');
  }

  if (options.renderMermaid) {
    result.mermaidPath = mermaidPath;
  }

  return result;
}

async function renderMermaidCli(
  input: string,
  output: string,
  type: 'svg' | 'png',
  options: RenderOptions,
  errors: string[]
): Promise<void> {
  const args = ['-i', input, '-o', output, '--theme', options.theme, '--scale', '1'];
  if (type === 'png') {
    args.push('--pngFit');
  }
  if (!options.renderMermaid) {
    args.push('--quiet');
  }
  if (options.mermaidConfigPath) {
    args.push('--configFile', options.mermaidConfigPath);
  }
  try {
    await execa('mmdc', args, { stdio: 'inherit' });
  } catch (err) {
    errors.push(`Failed to render ${type.toUpperCase()}: ${(err as Error).message}`);
  }
}
