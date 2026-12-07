export interface FailureLocation {
    readonly file: string;
    readonly line: number;
}
export interface TestFailure {
    readonly location: FailureLocation | null;
    readonly test: string;
    readonly message: readonly string[];
}
export interface Failure extends TestFailure {
    readonly suite: string;
}
export declare const failureIn: (suite: string, testFailure: TestFailure) => Failure;
