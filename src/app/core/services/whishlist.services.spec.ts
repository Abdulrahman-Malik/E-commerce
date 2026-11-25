import { TestBed } from '@angular/core/testing';
import { WhishlistServices } from './whishlist.services';

describe('WhishlistServices', () => {
  let service: WhishlistServices;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(WhishlistServices);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
