import { Component, input } from '@angular/core';

@Component({
  selector: 'tpma-image-card',
  template: `
    <div class="tpma-image-card-bg" [style.background-image]="'url(' + imageUrl() + ')'"></div>
    <div class="tpma-image-card-overlay"></div>
    <div class="tpma-image-card-body">
      @if (title()) {
        <h2 class="tpma-image-card-title">{{ title() }}</h2>
      }
      @if (subtitle()) {
        <p class="tpma-image-card-subtitle">{{ subtitle() }}</p>
      }
      <ng-content />
    </div>
  `,
  styles: `
    :host {
      position: relative;
      display: flex;
      min-height: 20rem;            /* min-h-80 */
      overflow: hidden;
      border-radius: 1rem;          /* rounded-2xl */
      border: 1px solid var(--tpma-border);
      color: #ffffff;
      box-shadow: 0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1);
    }
    .tpma-image-card-bg {
      position: absolute;
      inset: 0;
      background-size: cover;
      background-position: center;
      transition: transform 300ms ease;
    }
    :host(:hover) .tpma-image-card-bg {
      transform: scale(1.05);
    }
    @media (prefers-reduced-motion: reduce) {
      .tpma-image-card-bg { transition: none; }
      :host(:hover) .tpma-image-card-bg { transform: none; }
    }
    .tpma-image-card-overlay {
      position: absolute;
      inset: 0;
      background: linear-gradient(to top, rgb(0 0 0 / 0.85), rgb(0 0 0 / 0.5), rgb(0 0 0 / 0.1));
    }
    .tpma-image-card-body {
      position: relative;
      display: flex;
      flex-direction: column;
      justify-content: flex-end;
      align-items: flex-start;
      gap: 1rem;                    /* gap-4 */
      width: 100%;
      padding: 1.5rem;              /* p-6 */
    }
    .tpma-image-card-title {
      margin: 0;
      font-size: 1.5rem;            /* text-2xl */
      line-height: 2rem;
      font-weight: 700;
    }
    .tpma-image-card-subtitle {
      margin: -0.75rem 0 0;         /* tucks under the title */
      font-size: 0.875rem;
      color: rgb(255 255 255 / 0.8);
    }
  `,
})
export class TpmaImageCard {
  readonly imageUrl = input.required<string>();
  readonly title = input<string>();
  readonly subtitle = input<string>();
}
