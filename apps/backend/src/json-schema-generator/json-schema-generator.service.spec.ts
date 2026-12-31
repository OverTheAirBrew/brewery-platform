import { describe, expect, it } from 'vitest';
import { JsonSchemaGeneratorService } from './json-schema-generator.service';

describe('JsonSchemaGeneratorService', () => {
  const service = new JsonSchemaGeneratorService();

  it('generates object schema with optional anyOf', async () => {
    await expect(
      service.generateSchema(
        'Test',
        'Schema description',
        { mode: { type: 'string' } },
        {
          anyOf: [{ type: 'object', properties: { mode: { const: 'auto' } } }],
        },
      ),
    ).resolves.toEqual({
      title: 'Test',
      description: 'Schema description',
      type: 'object',
      properties: { mode: { type: 'string' } },
      anyOf: [{ type: 'object', properties: { mode: { const: 'auto' } } }],
    });
  });

  it('defaults anyOf to an empty array', async () => {
    await expect(
      service.generateSchema('Test', 'Description', {}, {}),
    ).resolves.toMatchObject({
      anyOf: [],
    });
  });

  it('generates conditional schema', async () => {
    await expect(
      service.generateIfSchema(
        { properties: { mode: { const: 'auto' } } },
        { properties: { speed: { type: 'number' } } },
      ),
    ).resolves.toEqual({
      if: { properties: { mode: { const: 'auto' } } },
      then: { properties: { speed: { type: 'number' } } },
    });
  });
});
