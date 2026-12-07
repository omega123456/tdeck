import { parse } from 'valibot';
export const ContainerSignal = {
    terminate: 'TERM',
    kill: 'KILL',
};
export class ContainerSetupError extends Error {
    constructor(message) {
        super(message);
        this.name = 'ContainerSetupError';
    }
}
export const defineContainerRuntime = (definition) => ({
    name: definition.name,
    optionsSchema: definition.optionsSchema,
    prepare: (context) => definition.prepare({
        ...context,
        options: parse(definition.optionsSchema, context.options),
    }),
});
