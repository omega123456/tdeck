import { type BaseIssue, type InferInput, type InferOutput } from 'valibot';
export declare const DEFAULT_OUTPUT_DIR = "test-results";
export declare const DEFAULT_CONCURRENCY = 1;
export declare const AUTO_REPORTER = "auto";
export declare const BailMode: {
    readonly cancel: "cancel";
    readonly wait: "wait";
};
export type BailMode = (typeof BailMode)[keyof typeof BailMode];
export declare const ProgressSource: {
    readonly marker: "marker";
    readonly none: "none";
};
export declare const RegexProgressKind: {
    readonly count: "count";
    readonly percent: "percent";
};
declare const Command: import("valibot").SchemaWithPipe<readonly [import("valibot").UnionSchema<[import("valibot").SchemaWithPipe<readonly [import("valibot").ArraySchema<import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, undefined>, import("valibot").MinLengthAction<string[], 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>], (issue: BaseIssue<unknown>) => string>, import("valibot").DescriptionAction<string | string[], "An argument list (runs without a shell) or a string (runs through the platform shell).">]>;
declare const StepPlacement: import("valibot").SchemaWithPipe<readonly [import("valibot").UnionSchema<[import("valibot").LiteralSchema<true, undefined>, import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>], (issue: BaseIssue<unknown>) => string>, import("valibot").DescriptionAction<string | true, "Runs the step inside the suite's container (true) or a named container. Steps run on the host by default.">]>;
declare const LifecycleStep: import("valibot").UnionSchema<[import("valibot").SchemaWithPipe<readonly [import("valibot").ArraySchema<import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, undefined>, import("valibot").MinLengthAction<string[], 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").StrictObjectSchema<{
    readonly command: import("valibot").SchemaWithPipe<readonly [import("valibot").UnionSchema<[import("valibot").SchemaWithPipe<readonly [import("valibot").ArraySchema<import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, undefined>, import("valibot").MinLengthAction<string[], 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>], (issue: BaseIssue<unknown>) => string>, import("valibot").DescriptionAction<string | string[], "An argument list (runs without a shell) or a string (runs through the platform shell).">]>;
    readonly cwd: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").DescriptionAction<string, "Relative to the suite cwd.">]>, undefined>;
    readonly container: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").UnionSchema<[import("valibot").LiteralSchema<true, undefined>, import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>], (issue: BaseIssue<unknown>) => string>, import("valibot").DescriptionAction<string | true, "Runs the step inside the suite's container (true) or a named container. Steps run on the host by default.">]>, undefined>;
}, undefined>], (issue: BaseIssue<unknown>) => string>;
export declare const CONTAINER_KEYS: readonly ["runtime", "mounts", "passEnv"];
declare const ContainerSchema: import("valibot").SchemaWithPipe<readonly [import("valibot").LooseObjectSchema<{
    readonly runtime: import("valibot").SchemaWithPipe<readonly [import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").DescriptionAction<string, "compose, compose-exec, docker, docker-exec or a plugin runtime. Other keys are options of that runtime.">]>;
    readonly mounts: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").ArraySchema<import("valibot").StrictObjectSchema<{
        readonly host: import("valibot").SchemaWithPipe<readonly [import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").DescriptionAction<string, "Relative to the config file's directory.">]>;
        readonly container: import("valibot").SchemaWithPipe<readonly [import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").RegexAction<string, (issue: BaseIssue<unknown>) => string>]>;
    }, undefined>, (issue: BaseIssue<unknown>) => string>, import("valibot").DescriptionAction<{
        host: string;
        container: string;
    }[], "Host to container path mappings; these win over detected mounts.">]>, undefined>;
    readonly passEnv: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").ArraySchema<import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, (issue: BaseIssue<unknown>) => string>, import("valibot").DescriptionAction<string[], "Host environment variables forwarded into the container. Defaults to [CI].">]>, undefined>;
}, undefined>, import("valibot").DescriptionAction<{
    runtime: string;
    mounts?: {
        host: string;
        container: string;
    }[] | undefined;
    passEnv?: string[] | undefined;
} & {
    [key: string]: unknown;
}, "Where and how the suite runs inside a container.">]>;
declare const ContainerReference: import("valibot").UnionSchema<[import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").SchemaWithPipe<readonly [import("valibot").LooseObjectSchema<{
    readonly runtime: import("valibot").SchemaWithPipe<readonly [import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").DescriptionAction<string, "compose, compose-exec, docker, docker-exec or a plugin runtime. Other keys are options of that runtime.">]>;
    readonly mounts: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").ArraySchema<import("valibot").StrictObjectSchema<{
        readonly host: import("valibot").SchemaWithPipe<readonly [import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").DescriptionAction<string, "Relative to the config file's directory.">]>;
        readonly container: import("valibot").SchemaWithPipe<readonly [import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").RegexAction<string, (issue: BaseIssue<unknown>) => string>]>;
    }, undefined>, (issue: BaseIssue<unknown>) => string>, import("valibot").DescriptionAction<{
        host: string;
        container: string;
    }[], "Host to container path mappings; these win over detected mounts.">]>, undefined>;
    readonly passEnv: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").ArraySchema<import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, (issue: BaseIssue<unknown>) => string>, import("valibot").DescriptionAction<string[], "Host environment variables forwarded into the container. Defaults to [CI].">]>, undefined>;
}, undefined>, import("valibot").DescriptionAction<{
    runtime: string;
    mounts?: {
        host: string;
        container: string;
    }[] | undefined;
    passEnv?: string[] | undefined;
} & {
    [key: string]: unknown;
}, "Where and how the suite runs inside a container.">]>], (issue: BaseIssue<unknown>) => string>;
declare const ResultsSchema: import("valibot").StrictObjectSchema<{
    readonly format: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, undefined>;
    readonly path: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").DescriptionAction<string, "Relative to the suite cwd. May be a glob.">]>, undefined>;
}, undefined>;
declare const CoverageSchema: import("valibot").StrictObjectSchema<{
    readonly format: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, undefined>;
    readonly path: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").DescriptionAction<string, "Relative to the suite cwd.">]>, undefined>;
    readonly gates: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").RecordSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").SchemaWithPipe<readonly [import("valibot").NumberSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinValueAction<number, 0, (issue: BaseIssue<unknown>) => string>, import("valibot").MaxValueAction<number, 100, (issue: BaseIssue<unknown>) => string>]>, (issue: BaseIssue<unknown>) => string>, import("valibot").DescriptionAction<{
        [x: string]: number;
    }, "Minimum percent per metric, for example lines: 90.">]>, undefined>;
}, undefined>;
declare const RegexWarningSchema: import("valibot").StrictObjectSchema<{
    readonly label: import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>;
    readonly pattern: import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>;
}, undefined>;
declare const DetectorWarningSchema: import("valibot").StrictObjectSchema<{
    readonly detector: import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>;
    readonly label: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, undefined>;
    readonly options: import("valibot").OptionalSchema<import("valibot").UnknownSchema, undefined>;
}, undefined>;
declare const WarningRule: import("valibot").UnionSchema<[import("valibot").StrictObjectSchema<{
    readonly label: import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>;
    readonly pattern: import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>;
}, undefined>, import("valibot").StrictObjectSchema<{
    readonly detector: import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>;
    readonly label: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, undefined>;
    readonly options: import("valibot").OptionalSchema<import("valibot").UnknownSchema, undefined>;
}, undefined>], (issue: BaseIssue<unknown>) => string>;
declare const RegexProgressSchema: import("valibot").StrictObjectSchema<{
    readonly regex: import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>;
    readonly kind: import("valibot").PicklistSchema<("count" | "percent")[], undefined>;
}, undefined>;
declare const ProgressSchema: import("valibot").UnionSchema<[import("valibot").PicklistSchema<("marker" | "none")[], undefined>, import("valibot").StrictObjectSchema<{
    readonly regex: import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>;
    readonly kind: import("valibot").PicklistSchema<("count" | "percent")[], undefined>;
}, undefined>], (issue: BaseIssue<unknown>) => string>;
export declare const SuiteSchema: import("valibot").StrictObjectSchema<{
    readonly preset: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, undefined>;
    readonly presetOptions: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").RecordSchema<import("valibot").StringSchema<undefined>, import("valibot").UnknownSchema, (issue: BaseIssue<unknown>) => string>, import("valibot").DescriptionAction<{
        [x: string]: unknown;
    }, "Options validated by the preset's own schema.">]>, undefined>;
    readonly name: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, undefined>;
    readonly runner: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, undefined>;
    readonly command: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").UnionSchema<[import("valibot").SchemaWithPipe<readonly [import("valibot").ArraySchema<import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, undefined>, import("valibot").MinLengthAction<string[], 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>], (issue: BaseIssue<unknown>) => string>, import("valibot").DescriptionAction<string | string[], "An argument list (runs without a shell) or a string (runs through the platform shell).">]>, undefined>;
    readonly before: import("valibot").OptionalSchema<import("valibot").ArraySchema<import("valibot").UnionSchema<[import("valibot").SchemaWithPipe<readonly [import("valibot").ArraySchema<import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, undefined>, import("valibot").MinLengthAction<string[], 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").StrictObjectSchema<{
        readonly command: import("valibot").SchemaWithPipe<readonly [import("valibot").UnionSchema<[import("valibot").SchemaWithPipe<readonly [import("valibot").ArraySchema<import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, undefined>, import("valibot").MinLengthAction<string[], 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>], (issue: BaseIssue<unknown>) => string>, import("valibot").DescriptionAction<string | string[], "An argument list (runs without a shell) or a string (runs through the platform shell).">]>;
        readonly cwd: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").DescriptionAction<string, "Relative to the suite cwd.">]>, undefined>;
        readonly container: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").UnionSchema<[import("valibot").LiteralSchema<true, undefined>, import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>], (issue: BaseIssue<unknown>) => string>, import("valibot").DescriptionAction<string | true, "Runs the step inside the suite's container (true) or a named container. Steps run on the host by default.">]>, undefined>;
    }, undefined>], (issue: BaseIssue<unknown>) => string>, (issue: BaseIssue<unknown>) => string>, undefined>;
    readonly after: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").ArraySchema<import("valibot").UnionSchema<[import("valibot").SchemaWithPipe<readonly [import("valibot").ArraySchema<import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, undefined>, import("valibot").MinLengthAction<string[], 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").StrictObjectSchema<{
        readonly command: import("valibot").SchemaWithPipe<readonly [import("valibot").UnionSchema<[import("valibot").SchemaWithPipe<readonly [import("valibot").ArraySchema<import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, undefined>, import("valibot").MinLengthAction<string[], 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>], (issue: BaseIssue<unknown>) => string>, import("valibot").DescriptionAction<string | string[], "An argument list (runs without a shell) or a string (runs through the platform shell).">]>;
        readonly cwd: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").DescriptionAction<string, "Relative to the suite cwd.">]>, undefined>;
        readonly container: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").UnionSchema<[import("valibot").LiteralSchema<true, undefined>, import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>], (issue: BaseIssue<unknown>) => string>, import("valibot").DescriptionAction<string | true, "Runs the step inside the suite's container (true) or a named container. Steps run on the host by default.">]>, undefined>;
    }, undefined>], (issue: BaseIssue<unknown>) => string>, (issue: BaseIssue<unknown>) => string>, import("valibot").DescriptionAction<(string | string[] | {
        command: string | string[];
        cwd?: string | undefined;
        container?: string | true | undefined;
    })[], "Always runs after the suite, even when it fails or is interrupted.">]>, undefined>;
    readonly container: import("valibot").OptionalSchema<import("valibot").UnionSchema<[import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").LiteralSchema<false, undefined>, import("valibot").SchemaWithPipe<readonly [import("valibot").LooseObjectSchema<{
        readonly runtime: import("valibot").SchemaWithPipe<readonly [import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").DescriptionAction<string, "compose, compose-exec, docker, docker-exec or a plugin runtime. Other keys are options of that runtime.">]>;
        readonly mounts: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").ArraySchema<import("valibot").StrictObjectSchema<{
            readonly host: import("valibot").SchemaWithPipe<readonly [import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").DescriptionAction<string, "Relative to the config file's directory.">]>;
            readonly container: import("valibot").SchemaWithPipe<readonly [import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").RegexAction<string, (issue: BaseIssue<unknown>) => string>]>;
        }, undefined>, (issue: BaseIssue<unknown>) => string>, import("valibot").DescriptionAction<{
            host: string;
            container: string;
        }[], "Host to container path mappings; these win over detected mounts.">]>, undefined>;
        readonly passEnv: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").ArraySchema<import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, (issue: BaseIssue<unknown>) => string>, import("valibot").DescriptionAction<string[], "Host environment variables forwarded into the container. Defaults to [CI].">]>, undefined>;
    }, undefined>, import("valibot").DescriptionAction<{
        runtime: string;
        mounts?: {
            host: string;
            container: string;
        }[] | undefined;
        passEnv?: string[] | undefined;
    } & {
        [key: string]: unknown;
    }, "Where and how the suite runs inside a container.">]>], (issue: BaseIssue<unknown>) => string>, undefined>;
    readonly env: import("valibot").OptionalSchema<import("valibot").RecordSchema<import("valibot").StringSchema<undefined>, import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, (issue: BaseIssue<unknown>) => string>, undefined>;
    readonly cwd: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").DescriptionAction<string, "Defaults to the config file's directory.">]>, undefined>;
    readonly tags: import("valibot").OptionalSchema<import("valibot").ArraySchema<import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, (issue: BaseIssue<unknown>) => string>, undefined>;
    readonly exclusive: import("valibot").OptionalSchema<import("valibot").BooleanSchema<(issue: BaseIssue<unknown>) => string>, undefined>;
    readonly results: import("valibot").OptionalSchema<import("valibot").StrictObjectSchema<{
        readonly format: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, undefined>;
        readonly path: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").DescriptionAction<string, "Relative to the suite cwd. May be a glob.">]>, undefined>;
    }, undefined>, undefined>;
    readonly coverage: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").StrictObjectSchema<{
        readonly format: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, undefined>;
        readonly path: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").DescriptionAction<string, "Relative to the suite cwd.">]>, undefined>;
        readonly gates: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").RecordSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").SchemaWithPipe<readonly [import("valibot").NumberSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinValueAction<number, 0, (issue: BaseIssue<unknown>) => string>, import("valibot").MaxValueAction<number, 100, (issue: BaseIssue<unknown>) => string>]>, (issue: BaseIssue<unknown>) => string>, import("valibot").DescriptionAction<{
            [x: string]: number;
        }, "Minimum percent per metric, for example lines: 90.">]>, undefined>;
    }, undefined>, import("valibot").DescriptionAction<{
        format?: string | undefined;
        path?: string | undefined;
        gates?: {
            [x: string]: number;
        } | undefined;
    }, "Declaring this block, even empty, turns coverage on.">]>, undefined>;
    readonly warnings: import("valibot").OptionalSchema<import("valibot").ArraySchema<import("valibot").UnionSchema<[import("valibot").StrictObjectSchema<{
        readonly label: import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>;
        readonly pattern: import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>;
    }, undefined>, import("valibot").StrictObjectSchema<{
        readonly detector: import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>;
        readonly label: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, undefined>;
        readonly options: import("valibot").OptionalSchema<import("valibot").UnknownSchema, undefined>;
    }, undefined>], (issue: BaseIssue<unknown>) => string>, (issue: BaseIssue<unknown>) => string>, undefined>;
    readonly progress: import("valibot").OptionalSchema<import("valibot").UnionSchema<[import("valibot").PicklistSchema<("marker" | "none")[], undefined>, import("valibot").StrictObjectSchema<{
        readonly regex: import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>;
        readonly kind: import("valibot").PicklistSchema<("count" | "percent")[], undefined>;
    }, undefined>], (issue: BaseIssue<unknown>) => string>, undefined>;
    readonly failureLocation: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").DescriptionAction<string, "A regex with named groups file and line.">]>, undefined>;
}, undefined>;
export declare const ConfigSchema: import("valibot").StrictObjectSchema<{
    readonly $schema: import("valibot").OptionalSchema<import("valibot").StringSchema<undefined>, undefined>;
    readonly title: import("valibot").OptionalSchema<import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, undefined>;
    readonly outputDir: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, "test-results">;
    readonly concurrency: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").NumberSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").IntegerAction<number, (issue: BaseIssue<unknown>) => string>, import("valibot").MinValueAction<number, 1, (issue: BaseIssue<unknown>) => string>]>, 1>;
    readonly bail: import("valibot").OptionalSchema<import("valibot").UnionSchema<[import("valibot").BooleanSchema<undefined>, import("valibot").SchemaWithPipe<readonly [import("valibot").NumberSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").IntegerAction<number, (issue: BaseIssue<unknown>) => string>, import("valibot").MinValueAction<number, 1, (issue: BaseIssue<unknown>) => string>]>], (issue: BaseIssue<unknown>) => string>, false>;
    readonly bailMode: import("valibot").OptionalSchema<import("valibot").PicklistSchema<("cancel" | "wait")[], undefined>, "cancel">;
    readonly failOnWarnings: import("valibot").OptionalSchema<import("valibot").BooleanSchema<(issue: BaseIssue<unknown>) => string>, false>;
    readonly reporter: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, "auto">;
    readonly reporters: import("valibot").OptionalSchema<import("valibot").ArraySchema<import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, (issue: BaseIssue<unknown>) => string>, readonly []>;
    readonly plugins: import("valibot").OptionalSchema<import("valibot").ArraySchema<import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, (issue: BaseIssue<unknown>) => string>, readonly []>;
    readonly containers: import("valibot").OptionalSchema<import("valibot").RecordSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<undefined>, import("valibot").RegexAction<string, (issue: BaseIssue<unknown>) => string>]>, import("valibot").SchemaWithPipe<readonly [import("valibot").LooseObjectSchema<{
        readonly runtime: import("valibot").SchemaWithPipe<readonly [import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").DescriptionAction<string, "compose, compose-exec, docker, docker-exec or a plugin runtime. Other keys are options of that runtime.">]>;
        readonly mounts: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").ArraySchema<import("valibot").StrictObjectSchema<{
            readonly host: import("valibot").SchemaWithPipe<readonly [import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").DescriptionAction<string, "Relative to the config file's directory.">]>;
            readonly container: import("valibot").SchemaWithPipe<readonly [import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").RegexAction<string, (issue: BaseIssue<unknown>) => string>]>;
        }, undefined>, (issue: BaseIssue<unknown>) => string>, import("valibot").DescriptionAction<{
            host: string;
            container: string;
        }[], "Host to container path mappings; these win over detected mounts.">]>, undefined>;
        readonly passEnv: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").ArraySchema<import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, (issue: BaseIssue<unknown>) => string>, import("valibot").DescriptionAction<string[], "Host environment variables forwarded into the container. Defaults to [CI].">]>, undefined>;
    }, undefined>, import("valibot").DescriptionAction<{
        runtime: string;
        mounts?: {
            host: string;
            container: string;
        }[] | undefined;
        passEnv?: string[] | undefined;
    } & {
        [key: string]: unknown;
    }, "Where and how the suite runs inside a container.">]>, (issue: BaseIssue<unknown>) => string>, {}>;
    readonly container: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").UnionSchema<[import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").SchemaWithPipe<readonly [import("valibot").LooseObjectSchema<{
        readonly runtime: import("valibot").SchemaWithPipe<readonly [import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").DescriptionAction<string, "compose, compose-exec, docker, docker-exec or a plugin runtime. Other keys are options of that runtime.">]>;
        readonly mounts: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").ArraySchema<import("valibot").StrictObjectSchema<{
            readonly host: import("valibot").SchemaWithPipe<readonly [import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").DescriptionAction<string, "Relative to the config file's directory.">]>;
            readonly container: import("valibot").SchemaWithPipe<readonly [import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").RegexAction<string, (issue: BaseIssue<unknown>) => string>]>;
        }, undefined>, (issue: BaseIssue<unknown>) => string>, import("valibot").DescriptionAction<{
            host: string;
            container: string;
        }[], "Host to container path mappings; these win over detected mounts.">]>, undefined>;
        readonly passEnv: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").ArraySchema<import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, (issue: BaseIssue<unknown>) => string>, import("valibot").DescriptionAction<string[], "Host environment variables forwarded into the container. Defaults to [CI].">]>, undefined>;
    }, undefined>, import("valibot").DescriptionAction<{
        runtime: string;
        mounts?: {
            host: string;
            container: string;
        }[] | undefined;
        passEnv?: string[] | undefined;
    } & {
        [key: string]: unknown;
    }, "Where and how the suite runs inside a container.">]>], (issue: BaseIssue<unknown>) => string>, import("valibot").DescriptionAction<string | ({
        runtime: string;
        mounts?: {
            host: string;
            container: string;
        }[] | undefined;
        passEnv?: string[] | undefined;
    } & {
        [key: string]: unknown;
    }), "Default container for suites that do not set one.">]>, undefined>;
    readonly suites: import("valibot").SchemaWithPipe<readonly [import("valibot").RecordSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<undefined>, import("valibot").RegexAction<string, (issue: BaseIssue<unknown>) => string>]>, import("valibot").StrictObjectSchema<{
        readonly preset: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, undefined>;
        readonly presetOptions: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").RecordSchema<import("valibot").StringSchema<undefined>, import("valibot").UnknownSchema, (issue: BaseIssue<unknown>) => string>, import("valibot").DescriptionAction<{
            [x: string]: unknown;
        }, "Options validated by the preset's own schema.">]>, undefined>;
        readonly name: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, undefined>;
        readonly runner: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, undefined>;
        readonly command: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").UnionSchema<[import("valibot").SchemaWithPipe<readonly [import("valibot").ArraySchema<import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, undefined>, import("valibot").MinLengthAction<string[], 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>], (issue: BaseIssue<unknown>) => string>, import("valibot").DescriptionAction<string | string[], "An argument list (runs without a shell) or a string (runs through the platform shell).">]>, undefined>;
        readonly before: import("valibot").OptionalSchema<import("valibot").ArraySchema<import("valibot").UnionSchema<[import("valibot").SchemaWithPipe<readonly [import("valibot").ArraySchema<import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, undefined>, import("valibot").MinLengthAction<string[], 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").StrictObjectSchema<{
            readonly command: import("valibot").SchemaWithPipe<readonly [import("valibot").UnionSchema<[import("valibot").SchemaWithPipe<readonly [import("valibot").ArraySchema<import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, undefined>, import("valibot").MinLengthAction<string[], 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>], (issue: BaseIssue<unknown>) => string>, import("valibot").DescriptionAction<string | string[], "An argument list (runs without a shell) or a string (runs through the platform shell).">]>;
            readonly cwd: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").DescriptionAction<string, "Relative to the suite cwd.">]>, undefined>;
            readonly container: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").UnionSchema<[import("valibot").LiteralSchema<true, undefined>, import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>], (issue: BaseIssue<unknown>) => string>, import("valibot").DescriptionAction<string | true, "Runs the step inside the suite's container (true) or a named container. Steps run on the host by default.">]>, undefined>;
        }, undefined>], (issue: BaseIssue<unknown>) => string>, (issue: BaseIssue<unknown>) => string>, undefined>;
        readonly after: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").ArraySchema<import("valibot").UnionSchema<[import("valibot").SchemaWithPipe<readonly [import("valibot").ArraySchema<import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, undefined>, import("valibot").MinLengthAction<string[], 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").StrictObjectSchema<{
            readonly command: import("valibot").SchemaWithPipe<readonly [import("valibot").UnionSchema<[import("valibot").SchemaWithPipe<readonly [import("valibot").ArraySchema<import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, undefined>, import("valibot").MinLengthAction<string[], 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>], (issue: BaseIssue<unknown>) => string>, import("valibot").DescriptionAction<string | string[], "An argument list (runs without a shell) or a string (runs through the platform shell).">]>;
            readonly cwd: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").DescriptionAction<string, "Relative to the suite cwd.">]>, undefined>;
            readonly container: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").UnionSchema<[import("valibot").LiteralSchema<true, undefined>, import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>], (issue: BaseIssue<unknown>) => string>, import("valibot").DescriptionAction<string | true, "Runs the step inside the suite's container (true) or a named container. Steps run on the host by default.">]>, undefined>;
        }, undefined>], (issue: BaseIssue<unknown>) => string>, (issue: BaseIssue<unknown>) => string>, import("valibot").DescriptionAction<(string | string[] | {
            command: string | string[];
            cwd?: string | undefined;
            container?: string | true | undefined;
        })[], "Always runs after the suite, even when it fails or is interrupted.">]>, undefined>;
        readonly container: import("valibot").OptionalSchema<import("valibot").UnionSchema<[import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").LiteralSchema<false, undefined>, import("valibot").SchemaWithPipe<readonly [import("valibot").LooseObjectSchema<{
            readonly runtime: import("valibot").SchemaWithPipe<readonly [import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").DescriptionAction<string, "compose, compose-exec, docker, docker-exec or a plugin runtime. Other keys are options of that runtime.">]>;
            readonly mounts: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").ArraySchema<import("valibot").StrictObjectSchema<{
                readonly host: import("valibot").SchemaWithPipe<readonly [import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").DescriptionAction<string, "Relative to the config file's directory.">]>;
                readonly container: import("valibot").SchemaWithPipe<readonly [import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").RegexAction<string, (issue: BaseIssue<unknown>) => string>]>;
            }, undefined>, (issue: BaseIssue<unknown>) => string>, import("valibot").DescriptionAction<{
                host: string;
                container: string;
            }[], "Host to container path mappings; these win over detected mounts.">]>, undefined>;
            readonly passEnv: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").ArraySchema<import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, (issue: BaseIssue<unknown>) => string>, import("valibot").DescriptionAction<string[], "Host environment variables forwarded into the container. Defaults to [CI].">]>, undefined>;
        }, undefined>, import("valibot").DescriptionAction<{
            runtime: string;
            mounts?: {
                host: string;
                container: string;
            }[] | undefined;
            passEnv?: string[] | undefined;
        } & {
            [key: string]: unknown;
        }, "Where and how the suite runs inside a container.">]>], (issue: BaseIssue<unknown>) => string>, undefined>;
        readonly env: import("valibot").OptionalSchema<import("valibot").RecordSchema<import("valibot").StringSchema<undefined>, import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, (issue: BaseIssue<unknown>) => string>, undefined>;
        readonly cwd: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").DescriptionAction<string, "Defaults to the config file's directory.">]>, undefined>;
        readonly tags: import("valibot").OptionalSchema<import("valibot").ArraySchema<import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, (issue: BaseIssue<unknown>) => string>, undefined>;
        readonly exclusive: import("valibot").OptionalSchema<import("valibot").BooleanSchema<(issue: BaseIssue<unknown>) => string>, undefined>;
        readonly results: import("valibot").OptionalSchema<import("valibot").StrictObjectSchema<{
            readonly format: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, undefined>;
            readonly path: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").DescriptionAction<string, "Relative to the suite cwd. May be a glob.">]>, undefined>;
        }, undefined>, undefined>;
        readonly coverage: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").StrictObjectSchema<{
            readonly format: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, undefined>;
            readonly path: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").DescriptionAction<string, "Relative to the suite cwd.">]>, undefined>;
            readonly gates: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").RecordSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").SchemaWithPipe<readonly [import("valibot").NumberSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinValueAction<number, 0, (issue: BaseIssue<unknown>) => string>, import("valibot").MaxValueAction<number, 100, (issue: BaseIssue<unknown>) => string>]>, (issue: BaseIssue<unknown>) => string>, import("valibot").DescriptionAction<{
                [x: string]: number;
            }, "Minimum percent per metric, for example lines: 90.">]>, undefined>;
        }, undefined>, import("valibot").DescriptionAction<{
            format?: string | undefined;
            path?: string | undefined;
            gates?: {
                [x: string]: number;
            } | undefined;
        }, "Declaring this block, even empty, turns coverage on.">]>, undefined>;
        readonly warnings: import("valibot").OptionalSchema<import("valibot").ArraySchema<import("valibot").UnionSchema<[import("valibot").StrictObjectSchema<{
            readonly label: import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>;
            readonly pattern: import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>;
        }, undefined>, import("valibot").StrictObjectSchema<{
            readonly detector: import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>;
            readonly label: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, undefined>;
            readonly options: import("valibot").OptionalSchema<import("valibot").UnknownSchema, undefined>;
        }, undefined>], (issue: BaseIssue<unknown>) => string>, (issue: BaseIssue<unknown>) => string>, undefined>;
        readonly progress: import("valibot").OptionalSchema<import("valibot").UnionSchema<[import("valibot").PicklistSchema<("marker" | "none")[], undefined>, import("valibot").StrictObjectSchema<{
            readonly regex: import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>;
            readonly kind: import("valibot").PicklistSchema<("count" | "percent")[], undefined>;
        }, undefined>], (issue: BaseIssue<unknown>) => string>, undefined>;
        readonly failureLocation: import("valibot").OptionalSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").SchemaWithPipe<readonly [import("valibot").StringSchema<(issue: BaseIssue<unknown>) => string>, import("valibot").MinLengthAction<string, 1, (issue: BaseIssue<unknown>) => string>]>, import("valibot").DescriptionAction<string, "A regex with named groups file and line.">]>, undefined>;
    }, undefined>, (issue: BaseIssue<unknown>) => string>, import("valibot").MinEntriesAction<{
        [x: string]: {
            preset?: string | undefined;
            presetOptions?: {
                [x: string]: unknown;
            } | undefined;
            name?: string | undefined;
            runner?: string | undefined;
            command?: string | string[] | undefined;
            before?: (string | string[] | {
                command: string | string[];
                cwd?: string | undefined;
                container?: string | true | undefined;
            })[] | undefined;
            after?: (string | string[] | {
                command: string | string[];
                cwd?: string | undefined;
                container?: string | true | undefined;
            })[] | undefined;
            container?: string | false | ({
                runtime: string;
                mounts?: {
                    host: string;
                    container: string;
                }[] | undefined;
                passEnv?: string[] | undefined;
            } & {
                [key: string]: unknown;
            }) | undefined;
            env?: {
                [x: string]: string;
            } | undefined;
            cwd?: string | undefined;
            tags?: string[] | undefined;
            exclusive?: boolean | undefined;
            results?: {
                format?: string | undefined;
                path?: string | undefined;
            } | undefined;
            coverage?: {
                format?: string | undefined;
                path?: string | undefined;
                gates?: {
                    [x: string]: number;
                } | undefined;
            } | undefined;
            warnings?: ({
                label: string;
                pattern: string;
            } | {
                detector: string;
                label?: string | undefined;
                options?: unknown;
            })[] | undefined;
            progress?: "marker" | "none" | {
                regex: string;
                kind: "count" | "percent";
            } | undefined;
            failureLocation?: string | undefined;
        };
    }, 1, (issue: BaseIssue<unknown>) => string>]>;
}, undefined>;
export type ConfigInput = InferInput<typeof ConfigSchema>;
export type Config = InferOutput<typeof ConfigSchema>;
export type SuiteConfig = InferOutput<typeof SuiteSchema>;
export type CommandConfig = InferOutput<typeof Command>;
export type BeforeStepConfig = InferOutput<typeof LifecycleStep>;
export type AfterStepConfig = BeforeStepConfig;
export type ContainerConfig = InferOutput<typeof ContainerSchema>;
export type ContainerReferenceConfig = InferOutput<typeof ContainerReference>;
export type StepPlacementConfig = InferOutput<typeof StepPlacement>;
export type ResultsConfig = InferOutput<typeof ResultsSchema>;
export type CoverageConfig = InferOutput<typeof CoverageSchema>;
export type WarningRuleConfig = InferOutput<typeof WarningRule>;
export type RegexWarningConfig = InferOutput<typeof RegexWarningSchema>;
export type DetectorWarningConfig = InferOutput<typeof DetectorWarningSchema>;
export type ProgressConfig = InferOutput<typeof ProgressSchema>;
export type RegexProgressConfig = InferOutput<typeof RegexProgressSchema>;
export declare const KEYS_BY_SHAPE: ReadonlyMap<string, readonly string[]>;
export {};
