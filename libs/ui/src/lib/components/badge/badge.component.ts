import { Component, input } from '@angular/core';

export type TpmaBadgeVariant = 'primary' | 'accent' | 'neutral';

@Component({
  selector: 'tpma-badge',
  template: `<span class="tpma-badge" [attr.data-variant]="variant()"><ng-content /></span>`,
  styles: `
    .tpma-badge {
      display: inline-flex;
      align-items: center;
      padding: 0.125rem 0.625rem;
      border-radius: 9999px;
      font-size: 0.75rem;
      font-weight: 600;
      line-height: 1.25rem;
    }
    .tpma-badge[data-variant='primary'] {
      background: var(--tpma-primary);
      color: var(--tpma-primary-foreground);
    }
    .tpma-badge[data-variant='accent'] {
      background: var(--tpma-accent);
      color: #ffffff;
    }
    .tpma-badge[data-variant='neutral'] {
      background: var(--tpma-surface-muted);
      color: var(--tpma-text-muted);
      border: 1px solid var(--tpma-border);
    }
  `,
})
export class TpmaBadge {
  readonly variant = input<TpmaBadgeVariant>('neutral');
}
