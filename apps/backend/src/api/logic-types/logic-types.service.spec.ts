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
