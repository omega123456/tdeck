import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { toJsonSchema } from '@valibot/to-json-schema';
import type { GenericSchema } from 'valibot';
import { ConfigSchema } from '../src/config/schema.ts';
import { ReportSchema } from '../src/reporters/report-schema.ts';

const SCHEMA_DIR = path.join(import.meta.dirname, '..', 'schema');
const JSON_INDENT = 2;

interface SchemaTarget {
  readonly file: string;
  readonly title: string;
  readonly schema: GenericSchema;
}

const TARGETS: readonly SchemaTarget[] = [
  { file: 'config.json', title: 'tdeck config', schema: ConfigSchema },
  { file: 'report.json', title: 'tdeck report', schema: ReportSchema },
];

mkdirSync(SCHEMA_DIR, { recursive: true });
for (const target of TARGETS) {
  const document = { ...toJsonSchema(target.schema), title: target.title };
  writeFileSync(
    path.join(SCHEMA_DIR, target.file),
    `${JSON.stringify(document, null, JSON_INDENT)}\n`,
  );
}
