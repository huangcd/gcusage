# Pipeline Patterns

Patterns for building pipelines, workspaces, and pipeline builders in Nitro V2.

---

## TumblingWindowPipeline Pattern

Use `TumblingWindowPipeline` for pipelines that run on a windowed schedule:

```typescript
import { TumblingWindowPipeline, Schedule, dateTime } from "@nitro/nitro";

export const MySchedule = new Schedule("Day", 1, dateTime.utc(2025, 7, 31));

class MyActivityPipeline extends TumblingWindowPipeline {
    constructor(category: string, activities: any[] = []) {
        super(
            {
                name: `MyApp_${category}_Pipeline`,
                schedule: MySchedule,
                concurrency: {
                    maxQueued: 10,
                    maxRuns: 10,
                },
                active: false,
            },
            activities
        );
    }
}

// Create pipeline instances
export const PassThru_Pipeline = new MyActivityPipeline("PassThru", [
    PassThru_RL1_Activity,
    PassThru_RL7_Activity,
    PassThru_RL28_Activity,
]);
```

### Schedule Types

| Schedule Type | Constructor |
|--------------|-------------|
| Daily | `new Schedule("Day", 1, startDate)` |
| Weekly | `new Schedule("Day", 7, startDate)` |
| Hourly | `new Schedule("Hour", 1, startDate)` |
| Custom days | `new Schedule("Day", n, startDate)` |

---

## Workspace Patterns

### workspace.add() Pattern

Register pipelines for production deployment:

```typescript
import workspace from "@workspace";

workspace.add(MyPipeline, ["ROW", "EUDB"]);
workspace.add(PassThru_Pipeline, ["ROW", "EUDB"]);
```

### workspace.dev() Pattern

Register entities for scaffolding or testing:

```typescript
import workspace from "@workspace";
import { dateTime } from "@nitro/nitro";

// Scaffold a pipeline to a partition
workspace.dev((t) => {
    t.scaffold(MyPipeline, "ROW");
    t.scaffold(AnotherPipeline, "EUDB");
});

// Define a test plan
workspace.dev((t) => {
    t.test("MyTestPlanName", [
        {
            entity: MyPipeline,
            startTime: dateTime.utc(2025, 8, 31),
            endTime: dateTime.utc(2025, 9, 1),
            partitions: ["ROW", "EUDB"],
        },
    ]);
});
```

### Difference Between add() and dev()

| Method | Purpose | Usage |
|--------|---------|-------|
| `workspace.add()` | Production deployment | `workspace.add(Pipeline, ["ROW", "EUDB"])` |
| `workspace.dev()` | Scaffolding/Testing | `workspace.dev((t) => t.scaffold(...))` |

---

## BasePipelineBuilder Pattern

Extend `BasePipelineBuilder` for complex multi-stage pipeline hierarchies:

```typescript
import { BasePipelineBuilder, EntityGroup, ExposableType, AlwaysOnContext } from "@labs/alwayson";

type MyConfig = MetricPipeMetaConfig<MyTemplateConfig>;

export class MyMetricPipelineBuilder extends BasePipelineBuilder<MyConfig> {
    constructor(config: MyConfig | string, context: AlwaysOnContext) {
        super(config, context);
    }

    protected _build() {
        const config = this.getConfig();
        const entities: EntityGroup[] = [];
        const exposedEntities: ExposableType[] = [];
        const datasets: StructuredStream<unknown>[] = [];

        // Build pipelines for each scenario
        for (const scenario of config.metricPipeTemplate.templateConfig.scenario) {
            this.buildScenarioPipelines(scenario, config, entities, datasets);
        }

        return {
            name: this.buildPipelineName(config.metricPipeTemplate.templateConfig.workloadName),
            datasets,
            entities,
            exposedEntities,
        };
    }
}
```

### Key Components

| Component | Description |
|-----------|-------------|
| `BasePipelineBuilder<Config>` | Base class with configuration handling |
| `EntityGroup` | Entity + partitions for workspace registration |
| `ExposableType` | Entities to expose (views, datasets) |
| `getConfig()` | Access the configuration object |
| `_build()` | Main method to implement |

---

## EntityGroup Pattern

Create entity groups for workspace registration:

```typescript
private createEntityGroup(entity: unknown, partitions: Partition[]): EntityGroup {
    return { entity, partitions };
}

// Usage
entities.push(this.createEntityGroup(myPipeline, ["ROW"]));
entities.push(this.createEntityGroup(myActivity, ["ROW", "EUDB"]));
```

---

## IContextBuilder Pattern

Implement for complex pipeline query builders:

```typescript
import { DerivedMetricBaseScopeActivityQuery, IDerivedMetricBaseDynamicTransform } from "@labs/udm";

export class MyScriptBuilder implements IContextBuilder {
    readonly context: MetricPipeContext;
    readonly config: MyConfig;

    constructor(context: MetricPipeContext, config: MyConfig) {
        this.context = context;
        this.config = config;
        this.onValidate();
    }

    public onValidate(): void {
        if (!this.config.isValid) {
            throw new Error("Invalid configuration");
        }
    }

    public build(query: DerivedMetricBaseScopeActivityQuery): IDerivedMetricBaseDynamicTransform {
        const lookupTable = this.createLookupTable(query);
        const processed = this.processData(query, lookupTable);
        return this.applyTransforms(query, processed);
    }
}
```

---

## MetricPipeContext Pattern

Build multi-stage pipelines with cross-stage dataset registry:

```typescript
class MetricPipeContext {
    private datasetList: Record<string, StructuredStream<unknown>> = {};
    
    registerDataset(key: string, dataset: StructuredStream<unknown>): void {
        this.datasetList[key] = dataset;
    }
    
    getDataset(key: string): StructuredStream<unknown> {
        return this.datasetList[key];
    }
    
    getDimensionList(): DimensionConfig[] {
        return this.config.dimensions;
    }
}
```

---

## Multi-Step Script Builder Pattern

Orchestrate pipeline steps:

```typescript
class MultiStepBuilder {
    build(query: ScopeActivityQuery): DynamicTransform {
        // Step 1: Create lookup tables
        const lookup = this.buildLookupTable(query);
        
        // Step 2: Categorize data
        const categorized = this.categorizeData(query, lookup);
        
        // Step 3: Process each category
        const processed = this.processCategories(query, categorized);
        
        // Step 4: Union results
        const unioned = this.unionResults(processed);
        
        // Step 5: Apply final transforms
        return this.applyFinalTransforms(query, unioned);
    }
}
```

---

## Scenario-Based Pipeline Configuration

Route pipeline variants based on enum scenarios:

```typescript
enum Scenario {
    ProductUsage = "ProductUsage",
    TenantUsage = "TenantUsage",
    Metrics = "Metrics",
}

private buildScenarioPipelines(scenario: Scenario, config: MyConfig): void {
    switch (scenario) {
        case Scenario.ProductUsage:
            this.buildProductUsagePipelines(config);
            break;
        case Scenario.TenantUsage:
            this.buildTenantUsagePipelines(config);
            break;
        case Scenario.Metrics:
            this.buildMetricsPipelines(config);
            break;
    }
}
```

---

## Dynamic View/Pipeline Naming Pattern

Build names dynamically based on parameters:

```typescript
function buildViewName(product: string, suffix: string, fast: boolean): string {
    return `${product}${suffix}_Metrics_WW${getFastModeSuffix(fast)}`;
}

function getFastModeSuffix(fast: boolean): string {
    return fast ? "_Fast" : "";
}

// Usage
const viewName = buildViewName("M365Copilot", "Commercial", true);
// Result: "M365CopilotCommercial_Metrics_WW_Fast"
```

---

## PipelineBucket Priority Pattern

Define pipeline priority ordering:

```typescript
enum PipelineBucket {
    Critical = 0,
    High = 1,
    Normal = 2,
    Low = 3,
}

interface PipelineConfig {
    name: string;
    bucket: PipelineBucket;
    jobPriority: number;
}

// Higher bucket = lower priority
// Within bucket, use jobPriority (higher = more important)
```

---

## Workload Configuration Pattern

Define reusable workload configurations for pipeline generators:

### Workload Interface Definition

```typescript
// Telemetry source configuration
interface TelemetrySource {
    name: string;
    description?: string;
    ariaTenantIdList?: string[];
    eventNameList?: string[];
    customWhereCondition?: string;
}

// Workload configuration
interface WorkloadConfig {
    workloadName: string;
    retention?: number;
    datasetLayout?: IDEAsLocationFactory;
    telemetrySources: TelemetrySource[];
    parquetCompressionEnabled?: boolean;
}

// Pipeline/View shared settings
interface PipelineViewConfig {
    tokenAllocation: number;
    maxConcurrency: number;
    jobPriority: number;
    schedule: Schedule;
    delay: Duration;
    pipelineMonitorEnabled?: boolean;
    exportView?: boolean;
    viewSLAMonitorEnabled?: boolean;
}
```

### Dataset Factory Pattern

```typescript
// Centralized dataset creation based on workload config
function getWorkloadDatasetMap(
    workloads: WorkloadConfig[],
    schema: DynamicSchema,
    datasetType: "Otel" | "Aria"
): Map<string, StructuredStream<any>> {
    const outputDatasets = new Map<string, StructuredStream<any>>();
    const createDataset = datasetType === "Aria" ? createAriaDataset : createOtelDataset;

    workloads.forEach((workload) => {
        const dataset = createDataset(workload, schema);
        outputDatasets.set(workload.workloadName, dataset);
    });

    return outputDatasets;
}
```

### Complete Builder Pattern Example

```typescript
// builder.ts - Unified pipeline setup
import workspace from "@workspace";

// Step 1: Validate workload configurations
validateUniqueWorkloads(otelWorkloadsConfig);

// Step 2: Create output datasets map
const workloadDatasetMap = getWorkloadDatasetMap(otelWorkloadsConfig, otelDatasetSchema, "Otel");

// Step 3: Create instances with explicit dependencies
const copilotConnector = new OtelCopilotConnector();
const copilotActivity = new OtelCopilotActivity(copilotConnector, workloadDatasetMap);
const copilotPipeline = new OtelCopilotPipeline(copilotActivity);
const copilotView = new OtelCopilotView(workloadDatasetMap);

// Step 4: Register all assets to workspace
workspace.add(copilotConnector, ["ROW", "EUDB"]);
workspace.add(copilotPipeline, ["ROW", "EUDB"]);
workspace.add(copilotView, ["ROW", "EUDB"]);

export { copilotConnector, copilotPipeline, copilotView };
```

### Validation Utility

```typescript
function validateUniqueWorkloads(workloads: WorkloadConfig[]): void {
    const workloadNames = new Set<string>();
    const duplicates: string[] = [];

    for (const workload of workloads) {
        if (workloadNames.has(workload.workloadName)) {
            duplicates.push(workload.workloadName);
        }
        workloadNames.add(workload.workloadName);
    }

    if (duplicates.length > 0) {
        throw new Error(`Duplicate workload names: ${duplicates.join(", ")}`);
    }
}
```
