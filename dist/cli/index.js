#!/usr/bin/env node
import process from 'node:process';
import { processSignals } from "../run/interrupt.js";
import { main } from "./main.js";
const ARGV_START = 2;
process.exitCode = await main({
    argv: process.argv.slice(ARGV_START),
    env: process.env,
    stdout: process.stdout,
    stderr: process.stderr,
    cwd: process.cwd(),
    signalSource: processSignals,
    exit: (code) => process.exit(code),
});
