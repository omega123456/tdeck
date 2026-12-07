import type { CaptureRequest, CapturedOutput, HostUser } from '../plugins/container-contracts.ts';
export declare const captureCommand: (request: CaptureRequest) => Promise<CapturedOutput>;
export declare function currentHostUser(): HostUser | null;
