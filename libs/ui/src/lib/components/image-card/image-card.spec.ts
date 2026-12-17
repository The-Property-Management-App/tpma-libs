import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TpmaImageCard } from './image-card';

@Component({
  imports: [TpmaImageCard],
  template: `
    <tpma-image-card [imageUrl]="imageUrl()" [title]="title()" [subtitle]="subtitle()">
      <a class="projected" href="/catalog/havenwood">Browse Havenwood</a>
    </tpma-image-card>
  `,
})
class Host {
  readonly imageUrl = signal('https://img.test/havenwood/panoramic-01.webp');
  readonly title = signal<string | undefined>('Havenwood');
  readonly subtitle = signal<string | undefined>('Single-family homes for long-term lease');
}

describe('TpmaImageCard', () => {
  let fixture: ComponentFixture<Host>;
  const q = (sel: string) => (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(sel);
  /** The URL inside the computed `background-image: url(...)` (jsdom serializes it quoted). */
  const background = () => q('.tpma-image-card-bg')?.style.backgroundImage.match(/^url\("?(.*?)"?\)$/)?.[1] ?? '';

  const set = async (changes: { imageUrl?: string; title?: string; subtitle?: string }) => {
    const host = fixture.componentInstance;
    if ('imageUrl' in changes) host.imageUrl.set(changes.imageUrl as string);
    if ('title' in changes) host.title.set(changes.title);
    if ('subtitle' in changes) host.subtitle.set(changes.subtitle);
    await fixture.whenStable();
  };

  beforeEach(async () => {
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
  });

  it('should create standalone with only the required imageUrl, rendering no text', async () => {
    const f = TestBed.createComponent(TpmaImageCard);
    f.componentRef.setInput('imageUrl', 'https://img.test/a.webp');
    await f.whenStable();
    const root = f.nativeElement as HTMLElement;

    expect(root.querySelector('.tpma-image-card-body')).toBeTruthy();
    expect(root.querySelector('.tpma-image-card-title')).toBeNull();
    expect(root.querySelector('.tpma-image-card-subtitle')).toBeNull();
  });

  it('should throw when imageUrl is never set', async () => {
    // Angular also logs the error; keep it out of the test output.
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const f = TestBed.createComponent(TpmaImageCard);
    await expect(f.whenStable()).rejects.toThrow(/NG0950/);
    log.mockRestore();
  });

  it('should render the background, overlay and body layers in order', () => {
    const host = q('tpma-image-card')!;
    expect(Array.from(host.children).map((c) => c.className)).toEqual([
      'tpma-image-card-bg',
      'tpma-image-card-overlay',
      'tpma-image-card-body',
    ]);
  });

  describe('background image', () => {
    it('should use imageUrl as the CSS background image', () => {
      expect(background()).toBe('https://img.test/havenwood/panoramic-01.webp');
    });

    it('should update when imageUrl changes', async () => {
      await set({ imageUrl: 'https://img.test/palmetto-pearl/panoramic-01.webp' });
      expect(background()).toBe('https://img.test/palmetto-pearl/panoramic-01.webp');
    });

    it('should be decorative: no <img>, so there is no missing alt text', () => {
      expect(q('img')).toBeNull();
    });

    // GAP: the URL is interpolated unquoted, as `url(<imageUrl>)`. A URL containing a
    // space, quote or parenthesis makes the declaration invalid CSS, so the browser
    // drops it and the card renders with no image. Flip to `it` once the URL is quoted.
    it.fails('should keep the background for URLs that contain spaces', async () => {
      await set({ imageUrl: 'https://img.test/havenwood/front porch.webp' });
      expect(background()).toBe('https://img.test/havenwood/front porch.webp');
    });
  });

  describe('title and subtitle', () => {
    it('should render the title as an h2 and the subtitle below it', () => {
      expect(q('.tpma-image-card-body h2.tpma-image-card-title')?.textContent?.trim()).toBe('Havenwood');
      expect(q('.tpma-image-card-body p.tpma-image-card-subtitle')?.textContent?.trim()).toBe(
        'Single-family homes for long-term lease',
      );
      const body = q('.tpma-image-card-body')!;
      expect(Array.from(body.children).map((c) => c.tagName)).toEqual(['H2', 'P', 'A']);
    });

    it('should omit the subtitle when it is not set', async () => {
      await set({ subtitle: undefined });
      expect(q('.tpma-image-card-title')?.textContent?.trim()).toBe('Havenwood');
      expect(q('.tpma-image-card-subtitle')).toBeNull();
    });

    it('should still render the subtitle when there is no title', async () => {
      await set({ title: undefined });
      expect(q('.tpma-image-card-title')).toBeNull();
      expect(q('.tpma-image-card-subtitle')?.textContent?.trim()).toBe('Single-family homes for long-term lease');
    });

    it('should treat empty strings as not set', async () => {
      await set({ title: '', subtitle: '' });
      expect(q('.tpma-image-card-title')).toBeNull();
      expect(q('.tpma-image-card-subtitle')).toBeNull();
    });

    it('should update when the inputs change', async () => {
      await set({ title: 'Palmetto & Pearl', subtitle: 'Gulf Coast vacation rentals' });
      expect(q('.tpma-image-card-title')?.textContent?.trim()).toBe('Palmetto & Pearl');
      expect(q('.tpma-image-card-subtitle')?.textContent?.trim()).toBe('Gulf Coast vacation rentals');
    });

    it('should render the title as text, not HTML', async () => {
      await set({ title: '<b>bold</b>' });
      expect(q('.tpma-image-card-title')?.querySelector('b')).toBeNull();
      expect(q('.tpma-image-card-title')?.textContent?.trim()).toBe('<b>bold</b>');
    });
  });

  describe('projected content', () => {
    it('should project content into the body after the title and subtitle', () => {
      expect(q('.tpma-image-card-body > a.projected')?.textContent).toBe('Browse Havenwood');
    });

    it('should project content even with no title or subtitle', async () => {
      await set({ title: undefined, subtitle: undefined });
      const body = q('.tpma-image-card-body')!;
      expect(Array.from(body.children).map((c) => c.className)).toEqual(['projected']);
    });
  });
});
