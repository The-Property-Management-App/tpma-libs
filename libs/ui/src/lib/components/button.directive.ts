import { Directive, input } from '@angular/core';

export type TpmaButtonVariant = 'primary' | 'secondary' | 'ghost';

@Directive({
  selector: 'button[tpmaButton], a[tpmaButton]',
  host: {
    class: 'tpma-btn',
    '[attr.data-variant]': 'variant()',
  },
})
export class TpmaButton {
  readonly variant = input<TpmaButtonVariant>('primary');
}
