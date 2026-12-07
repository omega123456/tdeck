import type { SuiteStep } from '../config/resolved.ts';
import { type ContainerInvocation } from '../plugins/container-contracts.ts';
import type { PreparedContainer } from './sessions.ts';
export type HostEnvironment = Readonly<Record<string, string | undefined>>;
export declare const containerRunName: (suiteKey: string) => string;
export interface InvocationRequest {
    readonly step: SuiteStep;
    readonly prepared: PreparedContainer;
    readonly hostEnv: HostEnvironment;
    readonly name: string;
}
export declare function containerInvocation(request: InvocationRequest): ContainerInvocation;
