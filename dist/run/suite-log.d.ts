export interface LogSink {
    write(text: string): void;
}
export declare class SuiteLog implements LogSink {
    #private;
    readonly path: string;
    private constructor();
    static open(file: string): SuiteLog;
    write(text: string): void;
    writeLine(line: string): void;
    close(): Promise<void>;
}
