# Terraform Plan Diagram Azure DevOps Extension

TerraformPlanDiagram@1 visualises Azure Terraform plan changes directly inside Azure Pipelines. The task consumes a Terraform plan (`.tfplan` or JSON) and renders action-aware diagrams grouped by Azure Resource Group, then publishes those outputs to the pipeline summary and as build artifacts.

## Features

- Supports Terraform `v1.5+` plans for Azure (`azurerm`) provider.
- Extracts create, update, delete, replace, move and unchanged actions.
- Groups resources by Resource Group (default), module, or subscription.
- Generates Mermaid source plus SVG/PNG diagrams using the bundled Mermaid CLI.
- Publishes diagrams to pipeline summary and as downloadable artifacts.
- Emits machine-readable summary JSON for downstream automation.
- Optional destroy guard to fail the pipeline on delete/replace actions.

## Task Inputs

| Name | Description | Default |
| ---- | ----------- | ------- |
| `planPath` | Path to the Terraform plan file (`.tfplan` or JSON). | — |
| `isJson` | Treat `planPath` as JSON produced by `terraform show -json`. | `false` |
| `grouping` | Resource grouping mode (`resourceGroup`, `module`, `subscription`). | `resourceGroup` |
| `showUnchangedContext` | Include unchanged neighbours for context. | `true` |
| `failOnDestroy` | Fail when deletes/replaces detected. | `false` |
| `outputDir` | Output directory for artifacts. | `$(Build.SourcesDirectory)/tf-diagram` |
| `theme` | Diagram theme (`light` or `dark`). | `dark` |
| `render` | Outputs to render (`mermaid`, `svg`, `png`). | `svg,png` |
| `collapseModules` | Collapse module path prefixes in node labels. | `true` |
| `maxNodes` | Node hard cap before truncation. | `800` |
| `terraformPath` | Terraform executable path/name. | `terraform` |

## Usage

```yaml
steps:
- task: TerraformCLI@1
  inputs:
    command: plan
    workingDirectory: infra
    environmentServiceName: \
    commandOptions: '-out=$(Build.SourcesDirectory)/infra/plan.tfplan'

- task: TerraformPlanDiagram@1
  inputs:
    planPath: '$(Build.SourcesDirectory)/infra/plan.tfplan'
    showUnchangedContext: true
    failOnDestroy: false
    grouping: 'resourceGroup'
```

See [`samples/`](./samples) for plan fixtures and [`tests/`](./tests) for automated coverage.

## Development

```bash
npm install
npm run build
npm test
```

Package the extension with the Azure DevOps CLI:

```bash
npm run build
npx tfx extension create --manifest-globs vss-extension.json
```

The generated `.vsix` contains the compiled task (`dist/task`) and static assets under `icons/`.
