import * as tl from 'azure-pipelines-task-lib/task';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { execa } from 'execa';
import { buildMermaid } from './graph-builder';
import { parsePlan } from './plan-parser';
import { renderOutputs } from './renderer';
import { writeSummary } from './summary';
import {
  DiagramGrouping,
  PlanJson,
  PlanParserOptions,
  RenderOptions
} from './types';

async function run(): Promise<void> {
  try {
    const planPath = tl.getInput('planPath', true) as string;
    const resolvedPlanPath = resolve(planPath);
    const isJson = tl.getBoolInput('isJson', false);
    const grouping = (tl.getInput('grouping', false) as DiagramGrouping) || 'resourceGroup';
    const showUnchangedContext = tl.getBoolInput('showUnchangedContext', false);
    const failOnDestroy = tl.getBoolInput('failOnDestroy', false);
    const outputDir = tl.getInput('outputDir', false) || resolve(process.cwd(), 'tf-diagram');
    const theme = (tl.getInput('theme', false) as 'light' | 'dark') || 'dark';
    const collapseModules = tl.getBoolInput('collapseModules', false);
    const maxNodesInput = tl.getInput('maxNodes', false);
    const maxNodes = maxNodesInput ? parseInt(maxNodesInput, 10) : 800;
    const terraformPath = tl.getInput('terraformPath', false) || 'terraform';

    const renderInput = tl.getInput('render', false) || 'svg,png';
    const renderSet = new Set(
      renderInput
        .split(',')
        .map((item) => item.trim().toLowerCase())
        .filter(Boolean)
    );
    if (renderSet.size === 0) {
      renderSet.add('svg');
      renderSet.add('png');
    }

    const planJson = await loadPlan(terraformPath, resolvedPlanPath, isJson);
    const parseOptions: PlanParserOptions & { grouping: DiagramGrouping } = {
      includeContext: showUnchangedContext,
      maxNodes,
      grouping
    };
    const parsed = parsePlan(planJson, parseOptions);

    tl.debug(`Parsed ${parsed.nodes.length} nodes and ${parsed.edges.length} edges.`);

    const diagram = buildMermaid(parsed, {
      grouping,
      collapseModules,
      theme
    });

    const renderOptions: RenderOptions = {
      outputDir,
      renderSvg: renderSet.has('svg'),
      renderPng: renderSet.has('png'),
      renderMermaid: true,
      theme
    };

    const renderResult = await renderOutputs(diagram.mermaid, renderOptions);
    renderResult.errors.forEach((err) => tl.warning(err));

    const summaryArtifacts = await writeSummary(parsed, outputDir);

    if (renderResult.svgPath && renderSet.has('svg')) {
      tl.command('task.addattachment', { type: 'Distributedtask.Core.Summary', name: 'Terraform Plan Diagram' }, renderResult.svgPath);
    } else {
      tl.warning('SVG diagram unavailable, falling back to markdown summary.');
      tl.command(
        'task.addattachment',
        { type: 'Distributedtask.Core.Summary', name: 'Terraform Plan Diagram (Markdown)' },
        resolve(outputDir, 'summary.md')
      );
    }

    tl.command('artifact.upload', { artifactname: 'tf-diagram', containerfolder: 'tf-diagram' }, outputDir);

    const destroyCount = (summaryArtifacts.summary.totals.delete ?? 0) + (summaryArtifacts.summary.totals.replace ?? 0);
    if (failOnDestroy && destroyCount > 0) {
      tl.setResult(tl.TaskResult.Failed, `Destroy/Replace detected: delete=${summaryArtifacts.summary.totals.delete ?? 0}, replace=${summaryArtifacts.summary.totals.replace ?? 0}`);
      return;
    }

    tl.setResult(tl.TaskResult.Succeeded, 'Terraform Plan Diagram generated successfully.');
  } catch (error) {
    tl.setResult(tl.TaskResult.Failed, (error as Error).message);
  }
}

async function loadPlan(terraformPath: string, planPath: string, isJson: boolean): Promise<PlanJson> {
  if (isJson) {
    const content = await readFile(planPath, 'utf8');
    return JSON.parse(content) as PlanJson;
  }

  try {
    const { stdout } = await execa(terraformPath, ['show', '-json', planPath], {
      cwd: dirname(planPath)
    });
    return JSON.parse(stdout) as PlanJson;
  } catch (error) {
    throw new Error(`Failed to execute terraform show -json: ${(error as Error).message}`);
  }
}

run();
