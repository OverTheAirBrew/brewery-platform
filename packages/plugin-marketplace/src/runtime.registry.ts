import { Injectable } from '@nestjs/common';

export type PluginLifecycleState =
  'starting' | 'active' | 'degraded' | 'inactive' | 'error';

export type PluginRuntimeStatus = {
  packageName: string;
  version?: string;
  state: PluginLifecycleState;
  pid?: number;
  uptimeMs: number;
  restartCount: number;
  lastHeartbeatAt?: Date;
  lastError?: string;
  capabilities: {
    devices: string[];
    sensors: string[];
    actors: string[];
    logics: string[];
  };
};

@Injectable()
export class PluginRuntimeRegistry {
  private readonly runtimes = new Map<string, PluginRuntimeStatus>();

  register(
    packageName: string,
    status: Partial<Omit<PluginRuntimeStatus, 'packageName'>> = {},
  ) {
    const current = this.runtimes.get(packageName);
    this.runtimes.set(packageName, {
      packageName,
      state: 'starting',
      uptimeMs: 0,
      restartCount: 0,
      ...current,
      ...status,
      capabilities: {
        devices: [],
        sensors: [],
        actors: [],
        logics: [],
        ...current?.capabilities,
        ...status.capabilities,
      },
    });
  }

  get(packageName: string) {
    return this.runtimes.get(packageName);
  }

  list() {
    return [...this.runtimes.values()];
  }

  update(
    packageName: string,
    status: Partial<Omit<PluginRuntimeStatus, 'packageName'>>,
  ) {
    const current = this.runtimes.get(packageName);
    if (!current) {
      this.register(packageName, status);
      return;
    }
    this.runtimes.set(packageName, {
      ...current,
      ...status,
      capabilities: {
        ...current.capabilities,
        ...status.capabilities,
      },
    });
  }

  unregister(packageName: string) {
    this.runtimes.delete(packageName);
  }

  incrementRestartCount(packageName: string) {
    const restartCount =
      (this.runtimes.get(packageName)?.restartCount ?? 0) + 1;
    this.update(packageName, { restartCount });
    return restartCount;
  }

  heartbeat(packageName: string, pid: number, uptimeMs: number) {
    this.update(packageName, {
      pid,
      uptimeMs,
      lastHeartbeatAt: new Date(),
      state: 'active',
    });
  }
}
