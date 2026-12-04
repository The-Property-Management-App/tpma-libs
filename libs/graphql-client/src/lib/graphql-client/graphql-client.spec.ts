import { ComponentFixture, TestBed } from '@angular/core/testing';
import { GraphqlClient } from './graphql-client';

describe('GraphqlClient', () => {
  let component: GraphqlClient;
  let fixture: ComponentFixture<GraphqlClient>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GraphqlClient]
    }).compileComponents();

    fixture = TestBed.createComponent(GraphqlClient);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
