export const NO_OVERRIDES = {
    selection: { suites: [], tags: [], excludeTags: [] },
    concurrency: null,
    bail: null,
    bailAfter: null,
    coverage: true,
    reporter: null,
};
export const StepRole = {
    before: 'before',
    pre: 'pre',
    main: 'main',
    post: 'post',
    after: 'after',
};
export const CoverageSetupKind = {
    measure: 'measure',
    skipped: 'skipped',
    notConfigured: 'not configured',
};
