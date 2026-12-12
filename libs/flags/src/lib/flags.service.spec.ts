import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import type { Sink } from 'graphql-ws';
import { config as rxjsConfig } from 'rxjs';
import {
  FEATURE_FLAGS_CONFIG,
  FeatureFlag,
  FeatureFlagsConfig,
  FeatureFlagsService,
  provideFeatureFlags,
} from './flags.service';

type FlagChangedSink = Sink<{ data?: { flagChanged?: FeatureFlag | null } }>;

interface FakeWsClient {
  url: string;
  subscribe: ReturnType<typeof vi.fn>;
  dispose: ReturnType<typeof vi.fn>;
  unsubscribe: ReturnType<typeof vi.fn>;
  payload?: { query: string; variables: Record<string, unknown> };
  sink?: FlagChangedSink;
}

const ws = vi.hoisted(() => ({
  clients: [] as FakeWsClient[],
}));

vi.mock('graphql-ws', () => ({
  createClient: vi.fn((opts: { url: string }) => {
    const unsubscribe = vi.fn();
    const client: FakeWsClient = {
      url: opts.url,
      unsubscribe,
      dispose: vi.fn(() => Promise.resolve()),
      subscribe: vi.fn(),
    };
    client.subscribe.mockImplementation((payload, sink) => {
      client.payload = payload;
      client.sink = sink;
      return unsubscribe;
    });
    ws.clients.push(client);
    return client;
  }),
}));

const CONFIG: FeatureFlagsConfig = {
  apiUrl: 'http://test.local/graphql',
  wsUrl: 'ws://test.local/graphql',
};

function flag(overrides: Partial<FeatureFlag> = {}): FeatureFlag {
  return {
    org: 'acme',
    key: 'beta',
    enabled: true,
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('FeatureFlagsService', () => {
  let service: FeatureFlagsService;
  let http: HttpTestingController;

  function lastWs(): FakeWsClient {
    const client = ws.clients[ws.clients.length - 1];
    if (!client) throw new Error('No ws client created');
    return client;
  }

  beforeEach(() => {
    ws.clients.length = 0;
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideFeatureFlags(CONFIG),
      ],
    });
    service = TestBed.inject(FeatureFlagsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  describe('configuration', () => {
    it('provideFeatureFlags returns a value provider for the config token', () => {
      expect(provideFeatureFlags(CONFIG)).toEqual({
        provide: FEATURE_FLAGS_CONFIG,
        useValue: CONFIG,
      });
    });

    it('falls back to localhost defaults when no config is provided', () => {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({});
      expect(TestBed.inject(FEATURE_FLAGS_CONFIG)).toEqual({
        apiUrl: 'http://localhost:3000/graphql',
        wsUrl: 'ws://localhost:3000/graphql',
      });
    });

    it('is provided in root as a singleton', () => {
      expect(TestBed.inject(FeatureFlagsService)).toBe(service);
    });
  });

  describe('initial state', () => {
    it('has no flags', () => {
      expect(service.flags()).toEqual([]);
    });

    it('isEnabled returns false by default for unknown keys', () => {
      expect(service.isEnabled('anything')).toBe(false);
    });

    it('isEnabled returns the provided fallback for unknown keys', () => {
      expect(service.isEnabled('anything', true)).toBe(true);
    });
  });

  describe('connectOrg', () => {
    it('loads flags over HTTP with the org variable', () => {
      service.connectOrg('acme');

      const req = http.expectOne(CONFIG.apiUrl);
      expect(req.request.method).toBe('POST');
      expect(req.request.body.query).toContain('flags(org: $org)');
      expect(req.request.body.variables).toEqual({ org: 'acme' });

      const a = flag({ key: 'a', enabled: true });
      const b = flag({ key: 'b', enabled: false });
      req.flush({ data: { flags: [a, b] } });

      expect(service.flags()).toEqual([a, b]);
      expect(service.isEnabled('a')).toBe(true);
      expect(service.isEnabled('b', true)).toBe(false);
    });

    it('keys flags by key, with later duplicates winning', () => {
      service.connectOrg('acme');
      const first = flag({ key: 'dup', enabled: false });
      const second = flag({ key: 'dup', enabled: true });
      http.expectOne(CONFIG.apiUrl).flush({ data: { flags: [first, second] } });

      expect(service.flags()).toEqual([second]);
    });

    it.each([
      ['no data', {}],
      ['no flags', { data: {} }],
      ['null flags', { data: { flags: null } }],
    ])('treats a response with %s as an empty list', (_label, body) => {
      service.connectOrg('acme');
      http.expectOne(CONFIG.apiUrl).flush(body);
      expect(service.flags()).toEqual([]);
    });

    // Note: the initial-load subscribe() has no error handler, so an HTTP
    // failure surfaces as an RxJS unhandled error rather than being swallowed.
    it('leaves flags empty and reports an unhandled error when the HTTP load fails', async () => {
      const onUnhandledError = vi.fn();
      const previous = rxjsConfig.onUnhandledError;
      rxjsConfig.onUnhandledError = onUnhandledError;
      try {
        service.connectOrg('acme');
        http
          .expectOne(CONFIG.apiUrl)
          .flush('boom', { status: 500, statusText: 'Server Error' });

        // RxJS reports unhandled errors on a macrotask.
        await new Promise((resolve) => setTimeout(resolve));

        expect(service.flags()).toEqual([]);
        expect(onUnhandledError).toHaveBeenCalledTimes(1);
        expect(onUnhandledError.mock.calls[0][0]).toMatchObject({ status: 500 });
      } finally {
        rxjsConfig.onUnhandledError = previous;
      }
    });

    it('opens a graphql-ws subscription to the configured wsUrl for the org', () => {
      service.connectOrg('acme');
      http.expectOne(CONFIG.apiUrl).flush({ data: { flags: [] } });

      expect(ws.clients).toHaveLength(1);
      const client = lastWs();
      expect(client.url).toBe(CONFIG.wsUrl);
      expect(client.subscribe).toHaveBeenCalledTimes(1);
      expect(client.payload?.query).toContain('flagChanged(org: $org)');
      expect(client.payload?.variables).toEqual({ org: 'acme' });
    });

    it('is a no-op when called again with the same org', () => {
      service.connectOrg('acme');
      http.expectOne(CONFIG.apiUrl).flush({ data: { flags: [flag()] } });

      service.connectOrg('acme');

      http.expectNone(CONFIG.apiUrl);
      expect(ws.clients).toHaveLength(1);
      expect(lastWs().unsubscribe).not.toHaveBeenCalled();
      expect(service.flags()).toEqual([flag()]);
    });

    it('is a no-op when called with null before any org is connected', () => {
      service.connectOrg(null);
      http.expectNone(CONFIG.apiUrl);
      expect(ws.clients).toHaveLength(0);
    });

    it('switching orgs tears down the old subscription, clears flags and reconnects', () => {
      service.connectOrg('acme');
      http
        .expectOne(CONFIG.apiUrl)
        .flush({ data: { flags: [flag({ key: 'old' })] } });
      const oldClient = lastWs();

      service.connectOrg('globex');

      expect(oldClient.unsubscribe).toHaveBeenCalledTimes(1);
      expect(oldClient.dispose).toHaveBeenCalledTimes(1);
      expect(service.flags()).toEqual([]);

      const req = http.expectOne(CONFIG.apiUrl);
      expect(req.request.body.variables).toEqual({ org: 'globex' });
      const next = flag({ org: 'globex', key: 'new' });
      req.flush({ data: { flags: [next] } });

      expect(ws.clients).toHaveLength(2);
      expect(lastWs().payload?.variables).toEqual({ org: 'globex' });
      expect(service.flags()).toEqual([next]);
    });

    it('connecting to null disconnects and clears flags without reconnecting', () => {
      service.connectOrg('acme');
      http.expectOne(CONFIG.apiUrl).flush({ data: { flags: [flag()] } });
      const client = lastWs();

      service.connectOrg(null);

      expect(client.unsubscribe).toHaveBeenCalledTimes(1);
      expect(client.dispose).toHaveBeenCalledTimes(1);
      expect(service.flags()).toEqual([]);
      expect(ws.clients).toHaveLength(1);
      http.expectNone(CONFIG.apiUrl);
    });

    it('treats an empty string org like null (no load, no subscription)', () => {
      service.connectOrg('');
      http.expectNone(CONFIG.apiUrl);
      expect(ws.clients).toHaveLength(0);
    });

    // Likely bug: the HTTP load for a previous org is not cancelled or ignored,
    // so a late response populates the newly-connected org's flags.
    it.fails('ignores a late HTTP response from a previously connected org', () => {
      service.connectOrg('acme');
      const staleReq = http.expectOne(CONFIG.apiUrl);

      service.connectOrg('globex');
      const freshReq = http.expectOne(CONFIG.apiUrl);

      staleReq.flush({ data: { flags: [flag({ org: 'acme', key: 'stale' })] } });

      try {
        expect(service.flags()).toEqual([]);
      } finally {
        freshReq.flush({ data: { flags: [] } });
      }
    });
  });

  describe('live updates', () => {
    beforeEach(() => {
      service.connectOrg('acme');
      http.expectOne(CONFIG.apiUrl).flush({
        data: {
          flags: [
            flag({ key: 'a', enabled: false }),
            flag({ key: 'b', enabled: true }),
          ],
        },
      });
    });

    it('updates an existing flag from a flagChanged event', () => {
      const updated = flag({ key: 'a', enabled: true, updatedAt: '2026-02-02T00:00:00.000Z' });
      lastWs().sink?.next({ data: { flagChanged: updated } });

      expect(service.isEnabled('a')).toBe(true);
      expect(service.flags()).toEqual([updated, flag({ key: 'b', enabled: true })]);
    });

    it('adds a previously unknown flag from a flagChanged event', () => {
      const added = flag({ key: 'c', enabled: true });
      lastWs().sink?.next({ data: { flagChanged: added } });

      expect(service.flags()).toHaveLength(3);
      expect(service.isEnabled('c')).toBe(true);
    });

    it.each([
      ['no data', {}],
      ['null flagChanged', { data: { flagChanged: null } }],
    ])('ignores events with %s', (_label, event) => {
      const before = service.flags();
      lastWs().sink?.next(event);
      expect(service.flags()).toBe(before);
    });

    it('swallows subscription errors and keeps existing flags', () => {
      const before = service.flags();
      expect(() => lastWs().sink?.error(new Error('socket closed'))).not.toThrow();
      expect(service.flags()).toEqual(before);
    });

    it('handles subscription completion without changing flags', () => {
      const before = service.flags();
      expect(() => lastWs().sink?.complete()).not.toThrow();
      expect(service.flags()).toEqual(before);
    });

    it('flags() is reactive to updates', () => {
      const first = service.flags();
      lastWs().sink?.next({ data: { flagChanged: flag({ key: 'b', enabled: false }) } });
      const second = service.flags();

      expect(second).not.toBe(first);
      expect(service.isEnabled('b', true)).toBe(false);
    });
  });

  describe('setFlag', () => {
    it('posts the mutation with org, key and enabled and returns the updated flag', async () => {
      const promise = service.setFlag('acme', 'beta', true);

      const req = http.expectOne(CONFIG.apiUrl);
      expect(req.request.method).toBe('POST');
      expect(req.request.body.query).toContain('setFlag(org: $org, key: $key, enabled: $enabled)');
      expect(req.request.body.variables).toEqual({ org: 'acme', key: 'beta', enabled: true });

      const updated = flag();
      req.flush({ data: { setFlag: updated } });

      await expect(promise).resolves.toEqual(updated);
    });

    it('applies the result locally when it belongs to the active org', async () => {
      service.connectOrg('acme');
      http
        .expectOne(CONFIG.apiUrl)
        .flush({ data: { flags: [flag({ key: 'beta', enabled: false })] } });

      const promise = service.setFlag('acme', 'beta', true);
      http.expectOne(CONFIG.apiUrl).flush({ data: { setFlag: flag({ key: 'beta', enabled: true }) } });
      await promise;

      expect(service.isEnabled('beta')).toBe(true);
      expect(service.flags()).toHaveLength(1);
    });

    it('does not apply the result locally when it belongs to another org', async () => {
      service.connectOrg('acme');
      http.expectOne(CONFIG.apiUrl).flush({ data: { flags: [] } });

      const promise = service.setFlag('globex', 'beta', true);
      const other = flag({ org: 'globex', key: 'beta', enabled: true });
      http.expectOne(CONFIG.apiUrl).flush({ data: { setFlag: other } });

      await expect(promise).resolves.toEqual(other);
      expect(service.flags()).toEqual([]);
      expect(service.isEnabled('beta')).toBe(false);
    });

    it('does not apply the result locally when no org is connected', async () => {
      const promise = service.setFlag('acme', 'beta', true);
      http.expectOne(CONFIG.apiUrl).flush({ data: { setFlag: flag() } });
      await promise;

      expect(service.flags()).toEqual([]);
    });

    it.each([
      ['no data', {}],
      ['no setFlag', { data: {} }],
      ['null setFlag', { data: { setFlag: null } }],
    ])('resolves to null when the response has %s', async (_label, body) => {
      service.connectOrg('acme');
      http.expectOne(CONFIG.apiUrl).flush({ data: { flags: [] } });

      const promise = service.setFlag('acme', 'beta', true);
      http.expectOne(CONFIG.apiUrl).flush(body);

      await expect(promise).resolves.toBeNull();
      expect(service.flags()).toEqual([]);
    });

    it('rejects when the HTTP request fails', async () => {
      const promise = service.setFlag('acme', 'beta', true);
      http
        .expectOne(CONFIG.apiUrl)
        .flush('nope', { status: 500, statusText: 'Server Error' });

      await expect(promise).rejects.toMatchObject({ status: 500 });
    });
  });

  describe('disconnect / ngOnDestroy', () => {
    it('is safe to call when never connected', () => {
      expect(() => service.disconnect()).not.toThrow();
      expect(() => service.ngOnDestroy()).not.toThrow();
    });

    it('unsubscribes and disposes the ws client once, even if called twice', () => {
      service.connectOrg('acme');
      http.expectOne(CONFIG.apiUrl).flush({ data: { flags: [] } });
      const client = lastWs();

      service.disconnect();
      service.disconnect();

      expect(client.unsubscribe).toHaveBeenCalledTimes(1);
      expect(client.dispose).toHaveBeenCalledTimes(1);
    });

    it('keeps the current flags and active org (only the socket is closed)', () => {
      service.connectOrg('acme');
      http.expectOne(CONFIG.apiUrl).flush({ data: { flags: [flag()] } });

      service.disconnect();

      expect(service.flags()).toEqual([flag()]);
      // Same org is still considered active, so reconnecting is a no-op.
      service.connectOrg('acme');
      http.expectNone(CONFIG.apiUrl);
      expect(ws.clients).toHaveLength(1);
    });

    it('ngOnDestroy disconnects', () => {
      service.connectOrg('acme');
      http.expectOne(CONFIG.apiUrl).flush({ data: { flags: [] } });
      const client = lastWs();

      service.ngOnDestroy();

      expect(client.unsubscribe).toHaveBeenCalledTimes(1);
      expect(client.dispose).toHaveBeenCalledTimes(1);
    });

    it('destroying the injector disconnects the service', () => {
      service.connectOrg('acme');
      http.expectOne(CONFIG.apiUrl).flush({ data: { flags: [] } });
      const client = lastWs();

      TestBed.resetTestingModule();

      expect(client.unsubscribe).toHaveBeenCalledTimes(1);
      expect(client.dispose).toHaveBeenCalledTimes(1);
    });
  });
});
