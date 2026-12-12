import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TpmaButton, TpmaButtonVariant } from './button.directive';

@Component({
  imports: [TpmaButton],
  template: `
    <button id="default" tpmaButton>Save</button>
    <button id="bound" tpmaButton [variant]="variant()">Cancel</button>
    <a id="link" tpmaButton variant="ghost" href="/x">Go</a>
    <button id="plain">Plain</button>
    <div id="div" tpmaButton>Not a button</div>
  `,
})
class Host {
  readonly variant = signal<TpmaButtonVariant>('secondary');
}

describe('TpmaButton', () => {
  let fixture: ComponentFixture<Host>;
  const el = (id: string) => (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(`#${id}`)!;

  beforeEach(async () => {
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
  });

  it('should add the tpma-btn class to buttons', () => {
    expect(el('default').classList).toContain('tpma-btn');
  });

  it('should default to the primary variant', () => {
    expect(el('default').getAttribute('data-variant')).toBe('primary');
  });

  it('should keep the element content', () => {
    expect(el('default').textContent?.trim()).toBe('Save');
  });

  it.each<TpmaButtonVariant>(['primary', 'secondary', 'ghost'])(
    'should reflect the bound %s variant as data-variant',
    async (variant) => {
      fixture.componentInstance.variant.set(variant);
      await fixture.whenStable();
      expect(el('bound').getAttribute('data-variant')).toBe(variant);
    },
  );

  it('should apply to anchors with a static variant', () => {
    expect(el('link').classList).toContain('tpma-btn');
    expect(el('link').getAttribute('data-variant')).toBe('ghost');
    expect(el('link').getAttribute('href')).toBe('/x');
  });

  it('should not apply to buttons without the tpmaButton attribute', () => {
    expect(el('plain').classList).not.toContain('tpma-btn');
    expect(el('plain').hasAttribute('data-variant')).toBe(false);
  });

  it('should not apply to elements other than button or a', () => {
    expect(el('div').classList).not.toContain('tpma-btn');
    expect(el('div').hasAttribute('data-variant')).toBe(false);
  });

  it('should keep existing classes on the host', async () => {
    @Component({
      imports: [TpmaButton],
      template: `<button tpmaButton class="w-full">x</button>`,
    })
    class ClassHost {}
    const f = TestBed.createComponent(ClassHost);
    await f.whenStable();
    const button = (f.nativeElement as HTMLElement).querySelector('button')!;
    expect(button.classList).toContain('w-full');
    expect(button.classList).toContain('tpma-btn');
  });
});
