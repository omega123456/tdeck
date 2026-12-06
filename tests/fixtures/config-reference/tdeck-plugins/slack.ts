import { number, strictObject } from 'valibot';
import { defineDetector, definePlugin, type Reporter } from 'tdeck';

const quietReporter: Reporter = {
  runStarted: () => undefined,
  suiteStarted: () => undefined,
  suiteProgress: () => undefined,
  suiteFinished: () => undefined,
  runStopping: () => undefined,
  runFinished: () => undefined,
  runAborted: () => undefined,
};

const slowTests = defineDetector({
  name: 'my-detector',
  optionsSchema: strictObject({ thresholdMs: number() }),
  defaultLabel: 'Slow tests',
  detect: () => [],
});

export default definePlugin((registrars) => {
  registrars.reporters.register({
    name: 'slack-summary',
    create: () => quietReporter,
  });
  registrars.detectors.register(slowTests);
});
