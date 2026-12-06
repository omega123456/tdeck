import type { Plugin, Reporter, ReporterContext } from 'tdeck';

const CUSTOM_REPORTER_NAME = 'custom-summary';

function createCustomReporter(context: ReporterContext): Reporter {
  return {
    runStarted: () => undefined,
    suiteStarted: () => undefined,
    suiteProgress: () => undefined,
    suiteFinished: () => undefined,
    runStopping: () => undefined,
    runFinished: (event) => {
      const count = event.run.entries.length;
      context.stderr.write(
        `${CUSTOM_REPORTER_NAME}: ${context.title} (${count} suites)\n`,
      );
    },
    runAborted: () => undefined,
  };
}

const customReporterPlugin: Plugin = (registrars) => {
  registrars.reporters.register({
    name: CUSTOM_REPORTER_NAME,
    create: createCustomReporter,
  });
};

export default customReporterPlugin;
