import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TpmaBadge, TpmaBadgeVariant } from './badge.component';

@Component({
  imports: [TpmaBadge],
  template: `<tpma-badge [variant]="variant()">Active</tpma-badge>`,
})
class Host {
  readonly variant = signal<TpmaBadgeVariant>('primary');
}

describe('TpmaBadge', () => {
  const badgeSpan = (el: HTMLElement) => el.querySelector<HTMLSpanElement>('span.tpma-badge');

  describe('defaults', () => {
    let fixture: ComponentFixture<TpmaBadge>;

    beforeEach(async () => {
      fixture = TestBed.createComponent(TpmaBadge);
      await fixture.whenStable();
    });

    it('should create', () => {
      expect(fixture.componentInstance).toBeTruthy();
    });

    it('should default to the neutral variant', () => {
      expect(fixture.componentInstance.variant()).toBe('neutral');
      expect(badgeSpan(fixture.nativeElement)?.getAttribute('data-variant')).toBe('neutral');
    });
  });

  describe('in a host', () => {
    let fixture: ComponentFixture<Host>;

    beforeEach(async () => {
      fixture = TestBed.createComponent(Host);
      await fixture.whenStable();
    });

    it('should project its content into the badge span', () => {
      expect(badgeSpan(fixture.nativeElement)?.textContent?.trim()).toBe('Active');
    });

    it.each<TpmaBadgeVariant>(['primary', 'accent', 'neutral'])(
      'should reflect the %s variant as data-variant',
      async (variant) => {
        fixture.componentInstance.variant.set(variant);
        await fixture.whenStable();
        expect(badgeSpan(fixture.nativeElement)?.getAttribute('data-variant')).toBe(variant);
      },
    );
  });
});
