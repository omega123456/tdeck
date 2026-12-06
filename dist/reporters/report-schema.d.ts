import { type InferOutput } from 'valibot';
export declare const REPORT_SCHEMA_VERSION = 1;
declare const ReportWarningSchema: import("valibot").UnionSchema<[import("valibot").StrictObjectSchema<{
    readonly label: import("valibot").StringSchema<undefined>;
    readonly file: import("valibot").StringSchema<undefined>;
    readonly count: import("valibot").SchemaWithPipe<readonly [import("valibot").NumberSchema<undefined>, import("valibot").IntegerAction<number, undefined>]>;
    readonly firstMessage: import("valibot").StringSchema<undefined>;
}, undefined>, import("valibot").StrictObjectSchema<{
    readonly label: import("valibot").StringSchema<undefined>;
    readonly file: import("valibot").NullSchema<undefined>;
    readonly count: import("valibot").SchemaWithPipe<readonly [import("valibot").NumberSchema<undefined>, import("valibot").IntegerAction<number, undefined>]>;
    readonly detail: import("valibot").StringSchema<undefined>;
}, undefined>], undefined>;
declare const ReportSuiteSchema: import("valibot").StrictObjectSchema<{
    readonly key: import("valibot").StringSchema<undefined>;
    readonly name: import("valibot").StringSchema<undefined>;
    readonly runner: import("valibot").StringSchema<undefined>;
    readonly state: import("valibot").PicklistSchema<readonly ["passed", "failed", "warned", "cancelled", "not run", "interrupted"], undefined>;
    readonly counts: import("valibot").StrictObjectSchema<{
        readonly passed: import("valibot").SchemaWithPipe<readonly [import("valibot").NumberSchema<undefined>, import("valibot").IntegerAction<number, undefined>]>;
        readonly failed: import("valibot").SchemaWithPipe<readonly [import("valibot").NumberSchema<undefined>, import("valibot").IntegerAction<number, undefined>]>;
        readonly flaky: import("valibot").SchemaWithPipe<readonly [import("valibot").NumberSchema<undefined>, import("valibot").IntegerAction<number, undefined>]>;
        readonly skipped: import("valibot").SchemaWithPipe<readonly [import("valibot").NumberSchema<undefined>, import("valibot").IntegerAction<number, undefined>]>;
    }, undefined>;
    readonly failures: import("valibot").ArraySchema<import("valibot").StrictObjectSchema<{
        readonly location: import("valibot").NullableSchema<import("valibot").StrictObjectSchema<{
            readonly file: import("valibot").StringSchema<undefined>;
            readonly line: import("valibot").SchemaWithPipe<readonly [import("valibot").NumberSchema<undefined>, import("valibot").IntegerAction<number, undefined>]>;
        }, undefined>, undefined>;
        readonly test: import("valibot").StringSchema<undefined>;
        readonly message: import("valibot").ArraySchema<import("valibot").StringSchema<undefined>, undefined>;
    }, undefined>, undefined>;
    readonly warnings: import("valibot").ArraySchema<import("valibot").UnionSchema<[import("valibot").StrictObjectSchema<{
        readonly label: import("valibot").StringSchema<undefined>;
        readonly file: import("valibot").StringSchema<undefined>;
        readonly count: import("valibot").SchemaWithPipe<readonly [import("valibot").NumberSchema<undefined>, import("valibot").IntegerAction<number, undefined>]>;
        readonly firstMessage: import("valibot").StringSchema<undefined>;
    }, undefined>, import("valibot").StrictObjectSchema<{
        readonly label: import("valibot").StringSchema<undefined>;
        readonly file: import("valibot").NullSchema<undefined>;
        readonly count: import("valibot").SchemaWithPipe<readonly [import("valibot").NumberSchema<undefined>, import("valibot").IntegerAction<number, undefined>]>;
        readonly detail: import("valibot").StringSchema<undefined>;
    }, undefined>], undefined>, undefined>;
    readonly coverage: import("valibot").StrictObjectSchema<{
        readonly status: import("valibot").PicklistSchema<("measured" | "skipped" | "no report" | "not configured")[], undefined>;
        readonly metrics: import("valibot").ArraySchema<import("valibot").StrictObjectSchema<{
            readonly name: import("valibot").StringSchema<undefined>;
            readonly value: import("valibot").NumberSchema<undefined>;
            readonly gate: import("valibot").NullableSchema<import("valibot").NumberSchema<undefined>, undefined>;
            readonly met: import("valibot").BooleanSchema<undefined>;
        }, undefined>, undefined>;
        readonly filesBelowGate: import("valibot").ArraySchema<import("valibot").StrictObjectSchema<{
            readonly file: import("valibot").StringSchema<undefined>;
            readonly metric: import("valibot").StrictObjectSchema<{
                readonly name: import("valibot").StringSchema<undefined>;
                readonly value: import("valibot").NumberSchema<undefined>;
                readonly gate: import("valibot").NullableSchema<import("valibot").NumberSchema<undefined>, undefined>;
                readonly met: import("valibot").BooleanSchema<undefined>;
            }, undefined>;
        }, undefined>, undefined>;
    }, undefined>;
    readonly exitCode: import("valibot").NullableSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").NumberSchema<undefined>, import("valibot").IntegerAction<number, undefined>]>, undefined>;
    readonly startedAt: import("valibot").NullableSchema<import("valibot").StringSchema<undefined>, undefined>;
    readonly finishedAt: import("valibot").NullableSchema<import("valibot").StringSchema<undefined>, undefined>;
    readonly durationMs: import("valibot").NullableSchema<import("valibot").NumberSchema<undefined>, undefined>;
    readonly logPath: import("valibot").NullableSchema<import("valibot").StringSchema<undefined>, undefined>;
    readonly notRunReason: import("valibot").NullableSchema<import("valibot").PicklistSchema<("stopped by bail" | "stopped by Ctrl-C")[], undefined>, undefined>;
}, undefined>;
export declare const ReportSchema: import("valibot").StrictObjectSchema<{
    readonly schemaVersion: import("valibot").LiteralSchema<1, undefined>;
    readonly tool: import("valibot").StrictObjectSchema<{
        readonly name: import("valibot").StringSchema<undefined>;
        readonly version: import("valibot").StringSchema<undefined>;
    }, undefined>;
    readonly title: import("valibot").StringSchema<undefined>;
    readonly startedAt: import("valibot").StringSchema<undefined>;
    readonly finishedAt: import("valibot").StringSchema<undefined>;
    readonly durationMs: import("valibot").NumberSchema<undefined>;
    readonly verdict: import("valibot").StrictObjectSchema<{
        readonly label: import("valibot").StringSchema<undefined>;
        readonly exitCode: import("valibot").SchemaWithPipe<readonly [import("valibot").NumberSchema<undefined>, import("valibot").IntegerAction<number, undefined>]>;
    }, undefined>;
    readonly failOnWarnings: import("valibot").BooleanSchema<undefined>;
    readonly scope: import("valibot").StrictObjectSchema<{
        readonly selected: import("valibot").SchemaWithPipe<readonly [import("valibot").NumberSchema<undefined>, import("valibot").IntegerAction<number, undefined>]>;
        readonly total: import("valibot").SchemaWithPipe<readonly [import("valibot").NumberSchema<undefined>, import("valibot").IntegerAction<number, undefined>]>;
        readonly filters: import("valibot").StrictObjectSchema<{
            readonly suites: import("valibot").ArraySchema<import("valibot").StringSchema<undefined>, undefined>;
            readonly tags: import("valibot").ArraySchema<import("valibot").StringSchema<undefined>, undefined>;
            readonly excludeTags: import("valibot").ArraySchema<import("valibot").StringSchema<undefined>, undefined>;
        }, undefined>;
    }, undefined>;
    readonly bail: import("valibot").NullableSchema<import("valibot").StrictObjectSchema<{
        readonly triggerSuite: import("valibot").StringSchema<undefined>;
        readonly failureCount: import("valibot").SchemaWithPipe<readonly [import("valibot").NumberSchema<undefined>, import("valibot").IntegerAction<number, undefined>]>;
        readonly cancelledCount: import("valibot").SchemaWithPipe<readonly [import("valibot").NumberSchema<undefined>, import("valibot").IntegerAction<number, undefined>]>;
        readonly notRunCount: import("valibot").SchemaWithPipe<readonly [import("valibot").NumberSchema<undefined>, import("valibot").IntegerAction<number, undefined>]>;
    }, undefined>, undefined>;
    readonly suites: import("valibot").ArraySchema<import("valibot").StrictObjectSchema<{
        readonly key: import("valibot").StringSchema<undefined>;
        readonly name: import("valibot").StringSchema<undefined>;
        readonly runner: import("valibot").StringSchema<undefined>;
        readonly state: import("valibot").PicklistSchema<readonly ["passed", "failed", "warned", "cancelled", "not run", "interrupted"], undefined>;
        readonly counts: import("valibot").StrictObjectSchema<{
            readonly passed: import("valibot").SchemaWithPipe<readonly [import("valibot").NumberSchema<undefined>, import("valibot").IntegerAction<number, undefined>]>;
            readonly failed: import("valibot").SchemaWithPipe<readonly [import("valibot").NumberSchema<undefined>, import("valibot").IntegerAction<number, undefined>]>;
            readonly flaky: import("valibot").SchemaWithPipe<readonly [import("valibot").NumberSchema<undefined>, import("valibot").IntegerAction<number, undefined>]>;
            readonly skipped: import("valibot").SchemaWithPipe<readonly [import("valibot").NumberSchema<undefined>, import("valibot").IntegerAction<number, undefined>]>;
        }, undefined>;
        readonly failures: import("valibot").ArraySchema<import("valibot").StrictObjectSchema<{
            readonly location: import("valibot").NullableSchema<import("valibot").StrictObjectSchema<{
                readonly file: import("valibot").StringSchema<undefined>;
                readonly line: import("valibot").SchemaWithPipe<readonly [import("valibot").NumberSchema<undefined>, import("valibot").IntegerAction<number, undefined>]>;
            }, undefined>, undefined>;
            readonly test: import("valibot").StringSchema<undefined>;
            readonly message: import("valibot").ArraySchema<import("valibot").StringSchema<undefined>, undefined>;
        }, undefined>, undefined>;
        readonly warnings: import("valibot").ArraySchema<import("valibot").UnionSchema<[import("valibot").StrictObjectSchema<{
            readonly label: import("valibot").StringSchema<undefined>;
            readonly file: import("valibot").StringSchema<undefined>;
            readonly count: import("valibot").SchemaWithPipe<readonly [import("valibot").NumberSchema<undefined>, import("valibot").IntegerAction<number, undefined>]>;
            readonly firstMessage: import("valibot").StringSchema<undefined>;
        }, undefined>, import("valibot").StrictObjectSchema<{
            readonly label: import("valibot").StringSchema<undefined>;
            readonly file: import("valibot").NullSchema<undefined>;
            readonly count: import("valibot").SchemaWithPipe<readonly [import("valibot").NumberSchema<undefined>, import("valibot").IntegerAction<number, undefined>]>;
            readonly detail: import("valibot").StringSchema<undefined>;
        }, undefined>], undefined>, undefined>;
        readonly coverage: import("valibot").StrictObjectSchema<{
            readonly status: import("valibot").PicklistSchema<("measured" | "skipped" | "no report" | "not configured")[], undefined>;
            readonly metrics: import("valibot").ArraySchema<import("valibot").StrictObjectSchema<{
                readonly name: import("valibot").StringSchema<undefined>;
                readonly value: import("valibot").NumberSchema<undefined>;
                readonly gate: import("valibot").NullableSchema<import("valibot").NumberSchema<undefined>, undefined>;
                readonly met: import("valibot").BooleanSchema<undefined>;
            }, undefined>, undefined>;
            readonly filesBelowGate: import("valibot").ArraySchema<import("valibot").StrictObjectSchema<{
                readonly file: import("valibot").StringSchema<undefined>;
                readonly metric: import("valibot").StrictObjectSchema<{
                    readonly name: import("valibot").StringSchema<undefined>;
                    readonly value: import("valibot").NumberSchema<undefined>;
                    readonly gate: import("valibot").NullableSchema<import("valibot").NumberSchema<undefined>, undefined>;
                    readonly met: import("valibot").BooleanSchema<undefined>;
                }, undefined>;
            }, undefined>, undefined>;
        }, undefined>;
        readonly exitCode: import("valibot").NullableSchema<import("valibot").SchemaWithPipe<readonly [import("valibot").NumberSchema<undefined>, import("valibot").IntegerAction<number, undefined>]>, undefined>;
        readonly startedAt: import("valibot").NullableSchema<import("valibot").StringSchema<undefined>, undefined>;
        readonly finishedAt: import("valibot").NullableSchema<import("valibot").StringSchema<undefined>, undefined>;
        readonly durationMs: import("valibot").NullableSchema<import("valibot").NumberSchema<undefined>, undefined>;
        readonly logPath: import("valibot").NullableSchema<import("valibot").StringSchema<undefined>, undefined>;
        readonly notRunReason: import("valibot").NullableSchema<import("valibot").PicklistSchema<("stopped by bail" | "stopped by Ctrl-C")[], undefined>, undefined>;
    }, undefined>, undefined>;
}, undefined>;
export type JsonReport = InferOutput<typeof ReportSchema>;
export type JsonReportSuite = InferOutput<typeof ReportSuiteSchema>;
export type JsonReportWarning = InferOutput<typeof ReportWarningSchema>;
export {};
