import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TpmaCard } from './card.component';

@Component({
  imports: [TpmaCard],
  template: `
    <tpma-card [title]="title()" [subtitle]="subtitle()">
      <p class="projected">Body content</p>
    </tpma-card>
  `,
})
class Host {
  readonly title = signal<string | undefined>('Unit 4B');
  readonly subtitle = signal<string | undefined>('2 bed / 1 bath');
}

describe('TpmaCard', () => {
  let fixture: ComponentFixture<Host>;
  const q = (sel: string) => (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(sel);

  const set = async (title: string | undefined, subtitle: string | undefined) => {
    fixture.componentInstance.title.set(title);
    fixture.componentInstance.subtitle.set(subtitle);
    await fixture.whenStable();
  };

  beforeEach(async () => {
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
  });

  it('should create standalone with no inputs, rendering only the body', async () => {
    const f = TestBed.createComponent(TpmaCard);
    await f.whenStable();
    const root = f.nativeElement as HTMLElement;
    expect(root.querySelector('section.tpma-card')).toBeTruthy();
    expect(root.querySelector('.tpma-card-body')).toBeTruthy();
    expect(root.querySelector('header')).toBeNull();
  });

  it('should project content into the body', () => {
    expect(q('.tpma-card-body .projected')?.textContent).toBe('Body content');
  });

  it('should render the title and subtitle in the header', () => {
    expect(q('header.tpma-card-header h3.tpma-card-title')?.textContent?.trim()).toBe('Unit 4B');
    expect(q('header.tpma-card-header p.tpma-card-subtitle')?.textContent?.trim()).toBe('2 bed / 1 bath');
  });

  it('should render the header before the body', () => {
    const section = q('section.tpma-card')!;
    expect(Array.from(section.children).map((c) => c.className)).toEqual([
      'tpma-card-header',
      'tpma-card-body',
    ]);
  });

  it('should omit the subtitle when it is not set', async () => {
    await set('Unit 4B', undefined);
    expect(q('.tpma-card-title')?.textContent?.trim()).toBe('Unit 4B');
    expect(q('.tpma-card-subtitle')).toBeNull();
  });

  it('should omit the whole header, including the subtitle, when there is no title', async () => {
    await set(undefined, '2 bed / 1 bath');
    expect(q('header')).toBeNull();
    expect(q('.tpma-card-subtitle')).toBeNull();
    expect(q('.tpma-card-body .projected')).toBeTruthy();
  });

  it('should treat an empty title as no title', async () => {
    await set('', 'sub');
    expect(q('header')).toBeNull();
  });

  it('should update the title when the input changes', async () => {
    await set('Unit 7A', '3 bed');
    expect(q('.tpma-card-title')?.textContent?.trim()).toBe('Unit 7A');
    expect(q('.tpma-card-subtitle')?.textContent?.trim()).toBe('3 bed');
  });

  it('should render the title as text, not HTML', async () => {
    await set('<b>bold</b>', undefined);
    expect(q('.tpma-card-title')?.querySelector('b')).toBeNull();
    expect(q('.tpma-card-title')?.textContent?.trim()).toBe('<b>bold</b>');
  });
});
