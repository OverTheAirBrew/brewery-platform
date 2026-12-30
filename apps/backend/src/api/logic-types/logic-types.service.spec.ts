import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LogicTypesService } from './logic-types.service';
import { LogicTypeNotFoundError } from './errors/logic-type-not-found-error';
import { TestBed } from '@suites/unit';
import { PLUGIN_REGISTRATIONS } from '../../plugins/plugins.abstractions';

describe('LogicTypesService', () => {
  let service: LogicTypesService;
  let mockLogicA: any;
  let mockLogicB: any;

  beforeEach(async () => {
    mockLogicA = {
      name: 'LegacyLogicA',
      getConfigOptions: vi.fn().mockResolvedValue({
        properties: {
          target: {
            type: 'number',
            default: 20,
          },
        },
        required: ['target'],
      }),
    };
    mockLogicB = {
      name: 'LegacyLogicB',
      getConfigOptions: vi.fn().mockResolvedValue({
        properties: {},
        required: [],
      }),
    } as any;

    const { unit } = await TestBed.solitary(LogicTypesService)
      .mock(PLUGIN_REGISTRATIONS.logics)
      .final([
        { id: 'logic-a', instance: mockLogicA },
        { id: 'logic-b', instance: mockLogicB },
      ])
      .compile();

    service = unit;
  });

  describe('getAll', () => {
    it('returns mapped logic types for all configured logics', async () => {
      const result = await service.getAll();

      expect(result).toStrictEqual([
        {
          name: 'logic-a',
          properties: [
            {
              name: 'target',
              type: 'number',
              required: true,
              defaultValue: 20,
            },
          ],
        },
        {
          name: 'logic-b',
          properties: [],
        },
      ]);

      expect(mockLogicA.getConfigOptions).toHaveBeenCalledWith(undefined);
      expect(mockLogicB.getConfigOptions).toHaveBeenCalledWith(undefined);
    });

    it('applies fallback defaults for select, number, and string properties', async () => {
      mockLogicA.getConfigOptions.mockResolvedValueOnce({
        properties: {
          mode: {
            enum: ['auto', 'manual'],
            default: 123,
          },
          threshold: {
            type: 'number',
            default: 'invalid',
          },
          label: {
            type: 'string',
          },
        },
        required: ['mode'],
      });

      const [mapped] = await service.getAll();

      expect(mapped.properties).toEqual([
        {
          name: 'mode',
          type: 'select-box',
          values: ['auto', 'manual'],
          defaultValue: 'auto',
          required: true,
        },
        {
          name: 'threshold',
          type: 'number',
          required: false,
          defaultValue: 0,
        },
        {
          name: 'label',
          type: 'string',
          required: false,
          placeholder: '',
        },
      ]);
    });

    it('uses explicit select defaults when provided as a string', async () => {
      mockLogicA.getConfigOptions.mockResolvedValueOnce({
        properties: {
          mode: {
            enum: ['auto', 'manual'],
            default: 'manual',
          },
        },
        required: [],
      });

      const [mapped] = await service.getAll();

      expect(mapped.properties).toEqual([
        {
          name: 'mode',
          type: 'select-box',
          values: ['auto', 'manual'],
          defaultValue: 'manual',
          required: false,
        },
      ]);
    });

    it('uses empty string when enum has no first value', async () => {
      mockLogicA.getConfigOptions.mockResolvedValueOnce({
        properties: {
          mode: {
            enum: [],
            default: 10,
          },
        },
        required: [],
      });

      const [mapped] = await service.getAll();

      expect(mapped.properties).toEqual([
        {
          name: 'mode',
          type: 'select-box',
          values: [],
          defaultValue: '',
          required: false,
        },
      ]);
    });
  });

  describe('getByNameRaw', () => {
    it('returns the logic with the matching name', async () => {
      await expect(service.getByNameRaw('logic-b')).resolves.toBe(mockLogicB);
    });

    it('throws when the logic name is not found', async () => {
      await expect(service.getByNameRaw('missing')).rejects.toBeInstanceOf(
        LogicTypeNotFoundError,
      );
    });
  });
});
