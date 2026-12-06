const isPresent = (entry) => entry[1] !== undefined;
export const declaredValues = (metrics, values) => Object.fromEntries(metrics
    .map((metric) => [metric, values[metric]])
    .filter(isPresent));
