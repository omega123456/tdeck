import {
  array,
  boolean,
  description,
  integer,
  literal,
  looseObject,
  maxValue,
  minEntries,
  minLength,
  minValue,
  number,
  optional,
  picklist,
  pipe,
  record,
  regex,
  strictObject,
  string,
  union,
  unknown,
  type BaseIssue,
  type InferInput,
  type InferOutput,
} from 'valibot';

export const DEFAULT_OUTPUT_DIR = 'test-results';
export const DEFAULT_CONCURRENCY = 1;
export const AUTO_REPORTER = 'auto';

export const BailMode = {
  cancel: 'cancel',
  wait: 'wait',
} as const;

export type BailMode = (typeof BailMode)[keyof typeof BailMode];

export const ProgressSource = {
  marker: 'marker',
  none: 'none',
} as const;

export const RegexProgressKind = {
  count: 'count',
  percent: 'percent',
} as const;

const SUITE_KEY_PATTERN = /^[\w.-]+$/;
const LOWEST_PERCENT = 0;
const HIGHEST_PERCENT = 100;

const expected =
  (description: string) =>
  (issue: BaseIssue<unknown>): string =>
    `expected ${description}, got ${issue.received}`;

const Text = string(expected('a string'));

const NonEmptyText = pipe(
  string(expected('a string')),
  minLength(1, expected('a non-empty string')),
);

const TextList = array(Text, expected('a list of strings'));

const PositiveWholeNumber = pipe(
  number(expected('a whole number')),
  integer(expected('a whole number')),
  minValue(1, expected('a number of at least 1')),
);

const Percent = pipe(
  number(expected('a percentage')),
  minValue(LOWEST_PERCENT, expected('a percentage from 0 to 100')),
  maxValue(HIGHEST_PERCENT, expected('a percentage from 0 to 100')),
);

const ArgumentCommand = pipe(
  array(NonEmptyText),
  minLength(1, expected('at least one argument')),
);

const Command = pipe(
  union(
    [ArgumentCommand, NonEmptyText],
    expected('a command as an argument list or a string'),
  ),
  description(
    'An argument list (runs without a shell) or a string (runs through the platform shell).',
  ),
);

const StepPlacement = pipe(
  union(
    [literal(true), NonEmptyText],
    expected("true (the suite's container) or a container name"),
  ),
  description(
    "Runs the step inside the suite's container (true) or a named container. Steps run on the host by default.",
  ),
);

const LifecycleStepObject = strictObject({
  command: Command,
  cwd: optional(pipe(NonEmptyText, description('Relative to the suite cwd.'))),
  container: optional(StepPlacement),
});

const LifecycleStep = union(
  [ArgumentCommand, NonEmptyText, LifecycleStepObject],
  expected('a command or { command, cwd, container }'),
);

const ABSOLUTE_CONTAINER_PATH = /^\//;

const MountSchema = strictObject({
  host: pipe(
    NonEmptyText,
    description("Relative to the config file's directory."),
  ),
  container: pipe(
    NonEmptyText,
    regex(ABSOLUTE_CONTAINER_PATH, expected('an absolute container path')),
  ),
});

export const CONTAINER_KEYS = ['runtime', 'mounts', 'passEnv'] as const;

const ContainerSchema = pipe(
  looseObject({
    runtime: pipe(
      NonEmptyText,
      description(
        'compose, compose-exec, docker, docker-exec or a plugin runtime. Other keys are options of that runtime.',
      ),
    ),
    mounts: optional(
      pipe(
        array(MountSchema, expected('a list of { host, container }')),
        description(
          'Host to container path mappings; these win over detected mounts.',
        ),
      ),
    ),
    passEnv: optional(
      pipe(
        TextList,
        description(
          'Host environment variables forwarded into the container. Defaults to [CI].',
        ),
      ),
    ),
  }),
  description('Where and how the suite runs inside a container.'),
);

const ContainerReference = union(
  [NonEmptyText, ContainerSchema],
  expected('a container name or a container definition'),
);

const ResultsSchema = strictObject({
  format: optional(NonEmptyText),
  path: optional(
    pipe(
      NonEmptyText,
      description('Relative to the suite cwd. May be a glob.'),
    ),
  ),
});

const GatesSchema = record(NonEmptyText, Percent, expected('a mapping'));

const CoverageSchema = strictObject({
  format: optional(NonEmptyText),
  path: optional(pipe(NonEmptyText, description('Relative to the suite cwd.'))),
  gates: optional(
    pipe(
      GatesSchema,
      description('Minimum percent per metric, for example lines: 90.'),
    ),
  ),
});

const RegexWarningSchema = strictObject({
  label: NonEmptyText,
  pattern: NonEmptyText,
});

const DetectorWarningSchema = strictObject({
  detector: NonEmptyText,
  label: optional(NonEmptyText),
  options: optional(unknown()),
});

const WarningRule = union(
  [RegexWarningSchema, DetectorWarningSchema],
  expected('{ label, pattern } or { detector, label, options }'),
);

const RegexProgressSchema = strictObject({
  regex: NonEmptyText,
  kind: picklist(Object.values(RegexProgressKind)),
});

const ProgressSchema = union(
  [picklist(Object.values(ProgressSource)), RegexProgressSchema],
  expected('marker, none or { regex, kind }'),
);

const EnvSchema = record(
  string(),
  string(expected('a string (quote numbers and booleans)')),
  expected('a mapping'),
);

export const SuiteSchema = strictObject({
  preset: optional(NonEmptyText),
  presetOptions: optional(
    pipe(
      record(string(), unknown(), expected('a mapping')),
      description("Options validated by the preset's own schema."),
    ),
  ),
  name: optional(NonEmptyText),
  runner: optional(NonEmptyText),
  command: optional(Command),
  before: optional(array(LifecycleStep, expected('a list of steps'))),
  after: optional(
    pipe(
      array(LifecycleStep, expected('a list of steps')),
      description(
        'Always runs after the suite, even when it fails or is interrupted.',
      ),
    ),
  ),
  container: optional(
    union(
      [NonEmptyText, literal(false), ContainerSchema],
      expected('a container name, a container definition or false'),
    ),
  ),
  env: optional(EnvSchema),
  cwd: optional(
    pipe(NonEmptyText, description("Defaults to the config file's directory.")),
  ),
  tags: optional(TextList),
  exclusive: optional(boolean(expected('true or false'))),
  results: optional(ResultsSchema),
  coverage: optional(
    pipe(
      CoverageSchema,
      description('Declaring this block, even empty, turns coverage on.'),
    ),
  ),
  warnings: optional(array(WarningRule, expected('a list of rules'))),
  progress: optional(ProgressSchema),
  failureLocation: optional(
    pipe(NonEmptyText, description('A regex with named groups file and line.')),
  ),
});

const keyOf = (kind: string) =>
  pipe(
    string(),
    regex(
      SUITE_KEY_PATTERN,
      expected(`a ${kind} key made of letters, digits, ".", "_" or "-"`),
    ),
  );

const SuiteKey = keyOf('suite');
const ContainerKey = keyOf('container');

export const ConfigSchema = strictObject({
  $schema: optional(string()),
  title: optional(Text),
  outputDir: optional(NonEmptyText, DEFAULT_OUTPUT_DIR),
  concurrency: optional(PositiveWholeNumber, DEFAULT_CONCURRENCY),
  bail: optional(
    union(
      [boolean(), PositiveWholeNumber],
      expected('true, false or a number of failed suites'),
    ),
    false,
  ),
  bailMode: optional(picklist(Object.values(BailMode)), BailMode.cancel),
  failOnWarnings: optional(boolean(expected('true or false')), false),
  reporter: optional(NonEmptyText, AUTO_REPORTER),
  reporters: optional(TextList, []),
  plugins: optional(TextList, []),
  containers: optional(
    record(ContainerKey, ContainerSchema, expected('a mapping of containers')),
    {},
  ),
  container: optional(
    pipe(
      ContainerReference,
      description('Default container for suites that do not set one.'),
    ),
  ),
  suites: pipe(
    record(SuiteKey, SuiteSchema, expected('a mapping of suites')),
    minEntries(1, expected('at least one suite')),
  ),
});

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

export const KEYS_BY_SHAPE: ReadonlyMap<string, readonly string[]> = new Map([
  ['', Object.keys(ConfigSchema.entries)],
  ['suites.*', Object.keys(SuiteSchema.entries)],
  ['suites.*.results', Object.keys(ResultsSchema.entries)],
  ['suites.*.coverage', Object.keys(CoverageSchema.entries)],
  ['suites.*.container.mounts.#', Object.keys(MountSchema.entries)],
]);
