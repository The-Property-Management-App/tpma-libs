import { HttpClient } from '@angular/common/http';
import {
  computed,
  inject,
  Injectable,
  InjectionToken,
  OnDestroy,
  Provider,
  signal,
} from '@angular/core';
import { Client, createClient } from 'graphql-ws';
import { firstValueFrom } from 'rxjs';

export interface FeatureFlag {
  org: string;
  key: string;
  enabled: boolean;
  updatedAt: string;
}

export interface FeatureFlagsConfig {
  apiUrl: string;
  wsUrl: string;
}

export const FEATURE_FLAGS_CONFIG = new InjectionToken<FeatureFlagsConfig>(
  'FEATURE_FLAGS_CONFIG',
  {
    factory: () => ({
      apiUrl: 'http://localhost:3000/graphql',
      wsUrl: 'ws://localhost:3000/graphql',
    }),
  }
);

export function provideFeatureFlags(config: FeatureFlagsConfig): Provider {
  return { provide: FEATURE_FLAGS_CONFIG, useValue: config };
}

@Injectable({ providedIn: 'root' })
export class FeatureFlagsService implements OnDestroy {
  private readonly http = inject(HttpClient);
  private readonly config = inject(FEATURE_FLAGS_CONFIG);

  private readonly flagMap = signal<Record<string, FeatureFlag>>({});
  private readonly activeOrg = signal<string | null>(null);
  private wsClient: Client | null = null;
  private disposeSub: (() => void) | null = null;

  readonly flags = computed(() => Object.values(this.flagMap()));

  connectOrg(org: string | null): void {
    if (this.activeOrg() === org) return;
    this.disconnect();
    this.activeOrg.set(org);
    this.flagMap.set({});

    if (!org) return;

    // 1. Initial load over HTTP
    this.http
      .post<{ data?: { flags?: FeatureFlag[] } }>(this.config.apiUrl, {
        query: `query ($org: String!) { flags(org: $org) { org key enabled updatedAt } }`,
        variables: { org },
      })
      .subscribe({
        next: (res) => {
          const list = res.data?.flags ?? [];
          const next: Record<string, FeatureFlag> = {};
          for (const f of list) {
            next[f.key] = f;
          }
          this.flagMap.set(next);
        },
      });

    // 2. Live updates over graphql-ws
    this.wsClient = createClient({ url: this.config.wsUrl });
    this.disposeSub = this.wsClient.subscribe<{ flagChanged: FeatureFlag }>(
      {
        query: `subscription ($org: String!) { flagChanged(org: $org) { org key enabled updatedAt } }`,
        variables: { org },
      },
      {
        next: (result) => {
          const updated = result.data?.flagChanged;
          if (!updated) return;
          this.flagMap.update((curr) => ({ ...curr, [updated.key]: updated }));
        },
        error: () => {
          // Handled silently for now; HTTP load already populated initial state
        },
        complete: () => {
          // Subscription closed
        },
      }
    );
  }

  isEnabled(key: string, fallback = false): boolean {
    return this.flagMap()[key]?.enabled ?? fallback;
  }

  async setFlag(org: string, key: string, enabled: boolean): Promise<FeatureFlag | null> {
    const res = await firstValueFrom(
      this.http.post<{ data?: { setFlag?: FeatureFlag } }>(this.config.apiUrl, {
        query: `mutation ($org: String!, $key: String!, $enabled: Boolean!) {
          setFlag(org: $org, key: $key, enabled: $enabled) { org key enabled updatedAt }
        }`,
        variables: { org, key, enabled },
      })
    );
    const updated = res.data?.setFlag ?? null;
    if (updated && updated.org === this.activeOrg()) {
      this.flagMap.update((curr) => ({ ...curr, [updated.key]: updated }));
    }
    return updated;
  }

  disconnect(): void {
    this.disposeSub?.();
    this.disposeSub = null;
    void this.wsClient?.dispose();
    this.wsClient = null;
  }

  ngOnDestroy(): void {
    this.disconnect();
  }
}
