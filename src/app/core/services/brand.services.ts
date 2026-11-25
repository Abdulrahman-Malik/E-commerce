import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment.development';
import { Brand } from '../models/brand.interface';

export interface BrandProduct {
  _id: string;
  title: string;
  slug: string;
  imageCover: string;
  price: number;
  priceAfterDiscount?: number;
  ratingsAverage: number;
  ratingsQuantity: number;
}

interface ApiList<T> {
  results?: number;
  data: T[];
}

interface ApiOne<T> {
  data: T;
}

@Injectable({
  providedIn: 'root',
})
export class BrandServices {
  private readonly httpClient = inject(HttpClient);

  getAllBrand(): Observable<ApiList<Brand>> {
    return this.httpClient.get<ApiList<Brand>>(environment.baseUrl + 'brands');
  }

  getSpecificBrands(brandId: string): Observable<ApiOne<Brand>> {
    return this.httpClient.get<ApiOne<Brand>>(environment.baseUrl + `brands/${brandId}`);
  }

  getProductsByBrand(brandId: string): Observable<ApiList<BrandProduct>> {
    return this.httpClient.get<ApiList<BrandProduct>>(environment.baseUrl + 'products', {
      params: { brand: brandId },
    });
  }
}
