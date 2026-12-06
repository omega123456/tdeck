import {
  Charset,
  type Reporter,
  type ReporterContext,
  type ReporterDefinition,
  type TerminalSize,
} from '../plugins/contracts.ts';
import { createPlainReporter } from './plain.ts';
import { panelWidthFor } from './view/columns.ts';
import {
  painterFor,
  renderStyledLine,
  type StyledLine,
} from './view/format.ts';
import { charsetFor, glyphsFor } from './view/glyphs.ts';
import {
  MIN_LIVE_ROWS,
  PanelState,
  renderPanel,
  SPINNER_INTERVAL_MS,
} from './view/panel.ts';
import { relativeLogsDir, renderSummary } from './view/summary.ts';

export const LIVE_REPORTER = 'live';

const DEFAULT_COLUMNS = 80;
const DEFAULT_ROWS = 24;
const SYNC_START = '\x1b[?2026h';
const SYNC_END = '\x1b[?2026l';
const ERASE_TO_END = '\x1b[J';

const eraseSequence = (lines: number): string =>
  lines === 0 ? '' : `\x1b[${lines}A\r${ERASE_TO_END}`;

function terminalSizeOf(context: ReporterContext): TerminalSize {
  if (context.terminal !== null) return context.terminal.size();
  return {
    columns: context.stdout.columns ?? DEFAULT_COLUMNS,
    rows: context.stdout.rows ?? DEFAULT_ROWS,
  };
}

function terminalCharsetOf(context: ReporterContext): Charset {
  if (context.terminal !== null) return context.terminal.charset;
  return charsetFor(context.env);
}

export interface LiveReporterOptions {
  readonly now?: () => Date;
  readonly intervalMs?: number;
}

class LiveSession implements Reporter {
  readonly #context: ReporterContext;
  readonly #now: () => Date;
  readonly #intervalMs: number;
  readonly #logsDir: string;
  #state: PanelState | null = null;
  #fallback: Reporter | null = null;
  #timer: NodeJS.Timeout | null = null;
  #drawnLines = 0;

  constructor(context: ReporterContext, options: LiveReporterOptions) {
    this.#context = context;
    this.#now = options.now ?? (() => new Date());
    this.#intervalMs = options.intervalMs ?? SPINNER_INTERVAL_MS;
    this.#logsDir = relativeLogsDir(context);
  }

  runStarted(event: Parameters<Reporter['runStarted']>[0]): void {
    const size = terminalSizeOf(this.#context);
    if (size.rows < MIN_LIVE_ROWS) {
      this.#fallback = createPlainReporter(this.#context);
      void this.#fallback.runStarted(event);
      return;
    }
    this.#state = PanelState.start(event.suites, event.startedAt);
    this.#drawPanel();
    this.#startTimer();
  }

  suiteStarted(event: Parameters<Reporter['suiteStarted']>[0]): void {
    if (this.#fallback !== null) {
      void this.#fallback.suiteStarted(event);
      return;
    }
    if (this.#state === null) return;
    this.#state = this.#state.suiteStarted(event.suite, event.startedAt);
    this.#drawPanel();
  }

  suiteProgress(event: Parameters<Reporter['suiteProgress']>[0]): void {
    if (this.#fallback !== null) {
      void this.#fallback.suiteProgress(event);
      return;
    }
    if (this.#state === null) return;
    this.#state = this.#state.suiteProgress(event.suite, event.reading);
    this.#drawPanel();
  }

  suiteFinished(event: Parameters<Reporter['suiteFinished']>[0]): void {
    if (this.#fallback !== null) {
      void this.#fallback.suiteFinished(event);
      return;
    }
    if (this.#state === null) return;
    this.#state = this.#state.suiteFinished(event.suite, event.result);
    this.#drawPanel();
  }

  runStopping(event: Parameters<Reporter['runStopping']>[0]): void {
    if (this.#fallback !== null) {
      void this.#fallback.runStopping(event);
      return;
    }
    if (this.#state === null) return;
    this.#state = this.#state.stopping(event.reason, event.cancelsRunning);
    this.#drawPanel();
  }

  runFinished(event: Parameters<Reporter['runFinished']>[0]): void {
    this.#stopTimer();
    if (this.#fallback !== null) {
      void this.#fallback.runFinished(event);
      return;
    }
    const size = terminalSizeOf(this.#context);
    const glyphs = glyphsFor(terminalCharsetOf(this.#context));
    const lines = renderSummary(event.run, {
      title: this.#context.title,
      failOnWarnings: this.#context.failOnWarnings,
      projectRoot: this.#context.projectRoot,
      outputDir: this.#context.outputDir,
      glyphs: glyphs,
      columns: size.columns,
    });
    this.#replaceFrame(lines, panelWidthFor(size.columns));
    this.#drawnLines = 0;
  }

  runAborted(event: Parameters<Reporter['runAborted']>[0]): void {
    this.#stopTimer();
    if (this.#fallback !== null) {
      void this.#fallback.runAborted(event);
    }
  }

  #startTimer(): void {
    if (this.#intervalMs <= 0) return;
    this.#timer = setInterval(() => {
      if (this.#state === null) return;
      this.#state = this.#state.tick();
      this.#drawPanel();
    }, this.#intervalMs);
    this.#timer.unref();
  }

  #stopTimer(): void {
    if (this.#timer === null) return;
    clearInterval(this.#timer);
    this.#timer = null;
  }

  #drawPanel(): void {
    if (this.#state === null) return;
    const size = terminalSizeOf(this.#context);
    const glyphs = glyphsFor(terminalCharsetOf(this.#context));
    const lines = renderPanel(this.#state, {
      title: this.#context.title,
      logsDir: this.#logsDir,
      size: size,
      glyphs: glyphs,
      now: this.#now(),
    });
    this.#replaceFrame(lines, panelWidthFor(size.columns));
    this.#drawnLines = lines.length;
  }

  #replaceFrame(lines: readonly StyledLine[], width: number): void {
    const glyphs = glyphsFor(terminalCharsetOf(this.#context));
    const painter = painterFor(this.#context.stdout, this.#context.env);
    const body = lines
      .map((line) =>
        renderStyledLine(line, painter, {
          width: width,
          ellipsis: glyphs.ellipsis,
        }),
      )
      .join('\n');
    const output = `${SYNC_START}${eraseSequence(this.#drawnLines)}${body}\n${SYNC_END}`;
    this.#context.stdout.write(output);
  }
}

export const createLiveReporter = (
  context: ReporterContext,
  options: LiveReporterOptions = {},
): Reporter => new LiveSession(context, options);

export const liveReporter: ReporterDefinition = {
  name: LIVE_REPORTER,
  create: (context) => createLiveReporter(context),
};
