import { spawn } from 'node:child_process';
import process from 'node:process';
import { COMMAND_NOT_FOUND_EXIT_CODE, SIGNALLED_EXIT_CODE, } from "../run/process.js";
export const captureCommand = (request) => new Promise((resolve) => {
    const [executable, ...args] = request.argv;
    const stdout = [];
    const stderr = [];
    const child = spawn(executable, args, {
        cwd: request.cwd,
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
    });
    child.stdout.on('data', (chunk) => stdout.push(String(chunk)));
    child.stderr.on('data', (chunk) => stderr.push(String(chunk)));
    child.on('error', (error) => resolve({
        exitCode: COMMAND_NOT_FOUND_EXIT_CODE,
        stdout: '',
        stderr: error.message,
    }));
    child.on('close', (code) => resolve({
        exitCode: code ?? SIGNALLED_EXIT_CODE,
        stdout: stdout.join(''),
        stderr: stderr.join(''),
    }));
});
export function currentHostUser() {
    const readUid = process.getuid;
    const readGid = process.getgid;
    if (readUid === undefined)
        return null;
    if (readGid === undefined)
        return null;
    return { uid: readUid(), gid: readGid() };
}
