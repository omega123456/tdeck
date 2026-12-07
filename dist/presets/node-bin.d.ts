import { type ArgvCommand, type PackageBinary } from '../plugins/contracts.ts';
export declare class MissingBinaryError extends Error {
    constructor(message: string);
}
export declare function resolvePackageBinary(binary: PackageBinary, cwd: string): ArgvCommand;
