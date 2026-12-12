import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { OrgThemeService } from './org-theme.service';

describe('OrgThemeService', () => {
  let service: OrgThemeService;
  let root: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(OrgThemeService);
    root = TestBed.inject(DOCUMENT).documentElement;
    delete root.dataset['org'];
  });

  afterEach(() => {
    delete root.dataset['org'];
  });

  it('should be provided in root as a singleton', () => {
    expect(TestBed.inject(OrgThemeService)).toBe(service);
  });

  it('should start with no active org and no data-org attribute', () => {
    expect(service.activeOrg()).toBeNull();
    expect(root.hasAttribute('data-org')).toBe(false);
  });

  it('should set the active org and the data-org attribute on <html>', () => {
    service.setOrg('palmetto-pearl');
    expect(service.activeOrg()).toBe('palmetto-pearl');
    expect(root.getAttribute('data-org')).toBe('palmetto-pearl');
  });

  it('should replace a previous org', () => {
    service.setOrg('palmetto-pearl');
    service.setOrg('havenwood');
    expect(service.activeOrg()).toBe('havenwood');
    expect(root.getAttribute('data-org')).toBe('havenwood');
  });

  it('should clear the active org and remove the attribute when set to null', () => {
    service.setOrg('havenwood');
    service.setOrg(null);
    expect(service.activeOrg()).toBeNull();
    expect(root.hasAttribute('data-org')).toBe(false);
  });

  it('should treat an empty string as clearing the attribute but keep it as the active org', () => {
    service.setOrg('havenwood');
    service.setOrg('');
    expect(service.activeOrg()).toBe('');
    expect(root.hasAttribute('data-org')).toBe(false);
  });

  it('should be safe to clear when no org was set', () => {
    expect(() => service.setOrg(null)).not.toThrow();
    expect(root.hasAttribute('data-org')).toBe(false);
  });

  it('should write to the injected DOCUMENT', () => {
    const fakeRoot = document.createElement('html');
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [{ provide: DOCUMENT, useValue: { documentElement: fakeRoot } }],
    });

    TestBed.inject(OrgThemeService).setOrg('havenwood');

    expect(fakeRoot.getAttribute('data-org')).toBe('havenwood');
    expect(root.hasAttribute('data-org')).toBe(false);
  });
});
