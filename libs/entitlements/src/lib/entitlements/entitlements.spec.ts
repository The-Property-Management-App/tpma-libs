import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Entitlements } from './entitlements';

describe('Entitlements', () => {
  let component: Entitlements;
  let fixture: ComponentFixture<Entitlements>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Entitlements]
    }).compileComponents();

    fixture = TestBed.createComponent(Entitlements);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
