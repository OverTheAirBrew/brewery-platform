import { ZodType, toJSONSchema } from 'zod';

export interface ConfigurationJsonSchema {
  type?: string;
  properties?: Record<string, any>;
  required?: string[];
  [key: string]: unknown;
}

export type ConfigurationSchema<TOutput, TContext = unknown> =
  | ZodType<TOutput>
  | ((context: TContext) => ZodType<TOutput> | Promise<ZodType<TOutput>>);

export async function resolveConfigurationSchema<TOutput, TContext>(
  schema: ConfigurationSchema<TOutput, TContext> | undefined,
  context: TContext,
): Promise<ZodType<TOutput> | undefined> {
  return typeof schema === 'function' ? await schema(context) : schema;
}

export async function configurationToJsonSchema<TOutput, TContext>(
  schema: ConfigurationSchema<TOutput, TContext> | undefined,
  context: TContext,
): Promise<ConfigurationJsonSchema> {
  const resolved = await resolveConfigurationSchema(schema, context);
  if (!resolved) {
    return {
      type: 'object',
      properties: {},
      required: [],
    };
  }

  return toJSONSchema(resolved, {
    target: 'draft-7',
  }) as ConfigurationJsonSchema;
}

export async function validateConfiguration<TOutput, TContext>(
  schema: ConfigurationSchema<TOutput, TContext> | undefined,
  value: unknown,
  context: TContext,
): Promise<boolean> {
  const resolved = await resolveConfigurationSchema(schema, context);
  if (!resolved) {
    return true;
  }

  return (await resolved.safeParseAsync(value)).success;
}
