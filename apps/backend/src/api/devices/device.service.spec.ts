import { DeviceService } from './device.service';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { vi } from 'vitest';
import { Mocked, TestBed } from '@suites/unit';
import { Device } from '../../data/entities/device.entity';
import { SingleUseCodesRepository } from '../../data/repositories/single-use-codes.repository';
import { MqttService } from '../../mqtt-client/mqtt-client.service';
import { REPOSITORIES } from '../../data/data.abstractions';
import { DeviceTypesService } from '../device-types/device-types.service';
import {
  MqttTestingDevice,
  TestingDevice,
} from '../../../test/helpers/test-providers/device';
import { DeviceNotFoundError } from './errors/device-not-found-error';
import { ConfigService } from '@nestjs/config';
import { InvalidCodeError } from './errors/invalid-code-error';
import { CodeDeviceNotFoundError } from './errors/code-device-not-found';
import { CodeExpiredError } from './errors/code-expired-error';
import { AddMqttUserMessage } from '../../mqtt-client/events/add-mqtt-user.message';
import { JsonSchemaGeneratorService } from '../../json-schema-generator/json-schema-generator.service';

describe('DeviceService', () => {
  let deviceService: DeviceService;

  let mockDeviceRepository: Mocked<typeof Device>;
  let mockMqttService: Mocked<MqttService>;
  let mockDeviceTypeService: Mocked<DeviceTypesService>;
  let mockSingleUseCodesRepository: Mocked<typeof SingleUseCodesRepository>;
  let mockConfigService: Mocked<ConfigService>;
  let mockJsonSchemaGeneratorService: Mocked<JsonSchemaGeneratorService>;
  const transaction = {
    commit: vi.fn(async () => undefined),
    rollback: vi.fn(async () => undefined),
  };

  beforeEach(async () => {
    const { unit, unitRef } = await TestBed.solitary(DeviceService).compile();

    deviceService = unit;

    mockDeviceRepository = unitRef.get<typeof Device>(
      REPOSITORIES.DeviceRepository,
    );
    mockMqttService = unitRef.get<MqttService>(MqttService);
    mockDeviceTypeService = unitRef.get<DeviceTypesService>(DeviceTypesService);
    mockSingleUseCodesRepository = unitRef.get<typeof SingleUseCodesRepository>(
      REPOSITORIES.SingleUseCodesRepository,
    );
    mockConfigService = unitRef.get<ConfigService>(ConfigService);
    mockJsonSchemaGeneratorService = unitRef.get<JsonSchemaGeneratorService>(
      JsonSchemaGeneratorService,
    );
    mockDeviceRepository.sequelize = {
      transaction: vi.fn(async () => transaction),
    } as never;
    mockSingleUseCodesRepository.sequelize = {
      transaction: vi.fn(async () => transaction),
    } as never;
    mockConfigService.getOrThrow.mockReturnValue({
      mqtt: {
        MQTT_URL: 'mqtt://localhost:1883',
      },
    });
    mockJsonSchemaGeneratorService.generateSchema.mockImplementation(
      async (_title, _description, properties, extra) =>
        ({ properties, anyOf: extra.anyOf }) as never,
    );
    transaction.commit.mockClear();
    transaction.rollback.mockClear();
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  describe('createDevice', () => {
    it('should create a new device', async () => {
      void mockDeviceRepository.create.mockResolvedValue({ id: 1 } as any);
      void mockDeviceTypeService.getByNameRaw.mockResolvedValue(
        new TestingDevice(),
      );

      const { id, code } = await deviceService.createDevice({
        name: 'device1',
        type: 'TestingDevice',
        config: {},
      });

      expect(id).toBe(1);
      expect(code).toBeUndefined();
    });

    it('should create a code when the device type requires MQTT credentials', async () => {
      void mockDeviceRepository.create.mockResolvedValue({ id: 1 } as any);
      void mockDeviceTypeService.getByNameRaw.mockResolvedValue(
        new MqttTestingDevice(),
      );
      void mockSingleUseCodesRepository.create.mockResolvedValue({
        code: '1234',
      } as any);

      const { id, code } = await deviceService.createDevice({
        name: 'device1',
        type: 'MqttTestingDevice',
        config: {},
      });

      expect(id).toBe(1);
      expect(code).toBeDefined();
    });

    it('rolls back transaction when device creation fails', async () => {
      void mockDeviceTypeService.getByNameRaw.mockResolvedValue(
        new TestingDevice(),
      );
      void mockDeviceRepository.create.mockRejectedValue(new Error('boom'));

      await expect(
        deviceService.createDevice({
          name: 'device1',
          type: 'TestingDevice',
          config: {},
        }),
      ).rejects.toThrow('boom');
      expect(transaction.rollback).toHaveBeenCalled();
      expect(transaction.commit).not.toHaveBeenCalled();
    });
  });

  describe('refreshCode', () => {
    it('refreshes code for existing device', async () => {
      void mockDeviceRepository.findByPk.mockResolvedValue({
        id: 'dev-1',
      } as any);
      void mockSingleUseCodesRepository.create.mockResolvedValue({
        code: '1234-5678',
      } as any);

      await expect(deviceService.refreshCode('dev-1')).resolves.toEqual({
        id: 'dev-1',
        code: '1234-5678',
      });
      expect(mockSingleUseCodesRepository.destroy).toHaveBeenCalled();
      expect(transaction.commit).toHaveBeenCalled();
    });

    it('throws when refreshing unknown device', async () => {
      void mockDeviceRepository.findByPk.mockResolvedValue(null);

      await expect(deviceService.refreshCode('dev-404')).rejects.toBeInstanceOf(
        DeviceNotFoundError,
      );
    });

    it('rolls back refresh transaction on failure', async () => {
      void mockDeviceRepository.findByPk.mockResolvedValue({
        id: 'dev-1',
      } as any);
      void mockSingleUseCodesRepository.create.mockRejectedValue(
        new Error('failed'),
      );

      await expect(deviceService.refreshCode('dev-1')).rejects.toThrow(
        'failed',
      );
      expect(transaction.rollback).toHaveBeenCalled();
    });
  });

  describe('exchangeSingleUseCode', () => {
    it('throws for invalid codes', async () => {
      void mockSingleUseCodesRepository.findOne.mockResolvedValue(null);
      await expect(
        deviceService.exchangeSingleUseCode('bad-code'),
      ).rejects.toBeInstanceOf(InvalidCodeError);
    });

    it('throws when code has no associated device', async () => {
      void mockSingleUseCodesRepository.findOne.mockResolvedValue({
        id: 1,
        device: null,
        expiresAt: new Date(Date.now() + 60_000),
      } as any);
      await expect(
        deviceService.exchangeSingleUseCode('code'),
      ).rejects.toBeInstanceOf(CodeDeviceNotFoundError);
    });

    it('throws for expired codes', async () => {
      void mockSingleUseCodesRepository.findOne.mockResolvedValue({
        id: 1,
        device: { id: 'dev-1', type: 'MqttTestingDevice' },
        expiresAt: new Date(Date.now() - 60_000),
      } as any);
      await expect(
        deviceService.exchangeSingleUseCode('expired'),
      ).rejects.toBeInstanceOf(CodeExpiredError);
    });

    it('exchanges valid code and provisions mqtt credentials', async () => {
      void mockSingleUseCodesRepository.findOne.mockResolvedValue({
        id: 2,
        device: {
          id: '11111111-1111-4111-8111-111111111111',
          type: 'MqttTestingDevice',
        },
        expiresAt: new Date(Date.now() + 60_000),
      } as any);
      void mockDeviceTypeService.getByNameRaw.mockResolvedValue(
        new MqttTestingDevice(),
      );

      const response = await deviceService.exchangeSingleUseCode('good-code');

      expect(response.deviceId).toBe('11111111-1111-4111-8111-111111111111');
      expect(response.mqtt.host).toBe('localhost');
      expect(response.mqtt.port).toBe(1883);
      expect(response.mqtt.tls).toBe(false);
      expect(response.mqtt.password).toBeTypeOf('string');
      expect(mockMqttService.sendMessage).toHaveBeenCalledWith(
        expect.any(AddMqttUserMessage),
      );
      expect(transaction.commit).toHaveBeenCalled();
    });

    it('rolls back exchange transaction when destroy fails', async () => {
      void mockSingleUseCodesRepository.findOne.mockResolvedValue({
        id: 2,
        device: {
          id: '11111111-1111-4111-8111-111111111111',
          type: 'MqttTestingDevice',
        },
        expiresAt: new Date(Date.now() + 60_000),
      } as any);
      void mockDeviceTypeService.getByNameRaw.mockResolvedValue(
        new MqttTestingDevice(),
      );
      void mockSingleUseCodesRepository.destroy.mockRejectedValue(
        new Error('delete failed'),
      );

      await expect(
        deviceService.exchangeSingleUseCode('good-code'),
      ).rejects.toThrow('delete failed');
      expect(transaction.rollback).toHaveBeenCalled();
    });
  });

  describe('type schemas', () => {
    it('returns merged sensor types schema', async () => {
      const sensorType = {
        name: 'sensor-a',
        getConfigOptions: vi.fn(async () => ({
          properties: { interval: { type: 'number' } },
        })),
      };
      void mockDeviceRepository.findAll.mockResolvedValue([
        { type: 'A', config: {} },
        { type: 'A', config: {} },
      ] as any);
      void mockDeviceTypeService.getByNameRaw.mockResolvedValue({
        sensors: [sensorType],
        actors: [],
      } as any);

      const schema = await deviceService.getAllSensorTypes();

      expect(schema).toMatchObject({
        properties: {
          type: {
            enum: ['sensor-a'],
          },
        },
      });
      expect(sensorType.getConfigOptions).toHaveBeenCalled();
    });

    it('returns merged actor types schema', async () => {
      const actorType = {
        name: 'actor-a',
        getConfigOptions: vi.fn(async () => ({
          properties: { pwm: { type: 'number' } },
        })),
      };
      void mockDeviceRepository.findAll.mockResolvedValue([
        { type: 'B', config: {} },
      ] as any);
      void mockDeviceTypeService.getByNameRaw.mockResolvedValue({
        sensors: [],
        actors: [actorType],
      } as any);

      const schema = await deviceService.getAllActorTypes();

      expect(schema).toMatchObject({
        properties: {
          type: {
            enum: ['actor-a'],
          },
        },
      });
      expect(actorType.getConfigOptions).toHaveBeenCalled();
    });
  });

  describe('getByIds', () => {
    it('should return devices for the given ids', async () => {
      void mockDeviceRepository.findAll.mockResolvedValue([
        { id: 1, name: 'device1' },
        { id: 2, name: 'device2' },
      ] as any);

      const result = await deviceService.getByIds(['1', '2']);

      expect(result).toMatchObject([
        { id: 1, name: 'device1' },
        { id: 2, name: 'device2' },
      ]);
    });
  });
});
