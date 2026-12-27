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

describe('DeviceService', () => {
  let deviceService: DeviceService;

  let mockDeviceRepository: Mocked<typeof Device>;
  let mockMqttService: Mocked<MqttService>;
  let mockDeviceTypeService: Mocked<DeviceTypesService>;
  let mockSingleUseCodesRepository: Mocked<typeof SingleUseCodesRepository>;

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
