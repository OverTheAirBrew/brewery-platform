import { describe, expect, it, vi } from 'vitest';
import { Authorizer } from './authorizer';

describe('Authorizer', () => {
  it('adds users and authenticates successfully', async () => {
    const authorizer = new Authorizer({});
    await authorizer.addUser('alice', 'password', ['topic/**'], ['topic/**']);

    const client = { id: 'c1' } as any;
    const authResult = await new Promise<boolean>((resolve, reject) => {
      authorizer.authenticate(
        client,
        'alice',
        Buffer.from('password'),
        (error: Error | null, success: boolean) => {
          if (error) {
            reject(error);
            return;
          }
          resolve(success);
        },
      );
    });

    expect(authResult).toBe(true);
    expect(client.user).toBe('alice');
  });

  it('rejects missing credentials during authentication', async () => {
    const authorizer = new Authorizer({});
    const callback = vi.fn();

    authorizer.authenticate(
      { id: 'c1' } as any,
      undefined,
      undefined,
      callback,
    );

    expect(callback).toHaveBeenCalledWith(null, false);
  });

  it('authorizes and rejects publish topics', async () => {
    const authorizer = new Authorizer({});
    await authorizer.addUser('alice', 'password', ['allowed/**'], ['**']);
    const callback = vi.fn();
    const client = { id: 'c1', user: 'alice' } as any;

    authorizer.authorizePublish(
      client,
      { topic: 'allowed/topic', payload: Buffer.from('p') } as any,
      callback,
    );
    expect(callback).toHaveBeenLastCalledWith(null);

    authorizer.authorizePublish(
      client,
      { topic: 'blocked/topic', payload: Buffer.from('p') } as any,
      callback,
    );
    expect((callback.mock.calls.at(-1) as any[])[0].message).toBe(
      'Publish not authorized',
    );
  });

  it('authorizes and rejects subscribe topics', async () => {
    const authorizer = new Authorizer({});
    await authorizer.addUser('alice', 'password', ['**'], ['allowed/**']);
    const done = vi.fn();
    const client = { id: 'c1', user: 'alice' } as any;

    authorizer.authorizeSubscribe(
      client,
      { topic: 'allowed/topic', qos: 0 } as any,
      done,
    );
    expect(done).toHaveBeenLastCalledWith(
      null,
      expect.objectContaining({ topic: 'allowed/topic' }),
    );

    authorizer.authorizeSubscribe(
      client,
      { topic: 'blocked/topic', qos: 0 } as any,
      done,
    );
    expect(done).toHaveBeenLastCalledWith(null, null);
  });

  it('updates publish/subscribe permissions with deduplication', async () => {
    const authorizer = new Authorizer({});
    await authorizer.addUser(
      'alice',
      'password',
      ['allowed/**'],
      ['allowed/**'],
    );

    authorizer.updateAuthorizePublishSubscribe(
      'alice',
      ['allowed/**', 'new/**'],
      ['allowed/**', 'new/**'],
    );

    expect(authorizer.users.alice.authorizePublish).toEqual([
      'allowed/**',
      'new/**',
    ]);
    expect(authorizer.users.alice.authorizeSubscribe).toEqual([
      'allowed/**',
      'new/**',
    ]);
  });

  it('throws when updating unknown users', () => {
    const authorizer = new Authorizer({});

    expect(() =>
      authorizer.updateAuthorizePublishSubscribe('unknown', [], []),
    ).toThrow('User unknown does not exist');
  });
});
