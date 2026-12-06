import type { Plugin, Reporter } from 'tdeck';

const CRASHING_REPORTER = 'crashing';

const reporter: Reporter = {
  runStarted: () => {
    throw new Error('simulated internal crash');
  },
  suiteStarted: () => undefined,
  suiteProgress: () => undefined,
  suiteFinished: () => undefined,
  runStopping: () => undefined,
  runFinished: () => undefined,
  runAborted: () => undefined,
};

const crashingPlugin: Plugin = (registrars) => {
  registrars.reporters.register({
    name: CRASHING_REPORTER,
    create: () => reporter,
  });
};

export default crashingPlugin;
