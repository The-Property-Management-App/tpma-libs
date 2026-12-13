import { Component, input } from '@angular/core';

@Component({
  selector: 'tpma-card',
  template: `
    <section class="tpma-card">
      @if (title()) {
        <header class="tpma-card-header">
          <h3 class="tpma-card-title">{{ title() }}</h3>
          @if (subtitle()) {
            <p class="tpma-card-subtitle">{{ subtitle() }}</p>
          }
        </header>
      }
      <div class="tpma-card-body"><ng-content /></div>
    </section>
  `,
  styles: `
    .tpma-card {
      background: var(--tpma-surface);
      border: 1px solid var(--tpma-border);
      border-radius: 0.75rem;
      padding: 1.25rem;
      color: var(--tpma-text);
    }
    .tpma-card-header {
      margin-bottom: 0.75rem;
    }
    .tpma-card-title {
      margin: 0;
      font-size: 1rem;
      font-weight: 600;
    }
    .tpma-card-subtitle {
      margin: 0.25rem 0 0;
      font-size: 0.875rem;
      color: var(--tpma-text-muted);
    }
  `,
})
export class TpmaCard {
  readonly title = input<string>();
  readonly subtitle = input<string>();
}
