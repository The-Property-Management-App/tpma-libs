import { DOCUMENT } from '@angular/common';
import { inject, Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class OrgThemeService {
  private readonly doc = inject(DOCUMENT);
  readonly activeOrg = signal<string | null>(null);

  setOrg(org: string | null): void {
    this.activeOrg.set(org);
    if (org) {
      this.doc.documentElement.dataset['org'] = org;
    } else {
      delete this.doc.documentElement.dataset['org'];
    }
  }
}
