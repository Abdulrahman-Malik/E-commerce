import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment.development';
import { Categories } from '../models/categories.interface';

export interface CategoryProduct {
  _id: string;
  title: string;
  slug: string;
  imageCover: string;
  price: number;
  priceAfterDiscount?: number;
  ratingsAverage: number;
  ratingsQuantity: number;
  brand?: { name: string };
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
export class CategoriesServices {
  private readonly httpClient = inject(HttpClient);

  allCategories(): Observable<ApiList<Categories>> {
    return this.httpClient.get<ApiList<Categories>>(environment.baseUrl + 'categories');
  }

  getSpecificCategory(categoryId: string): Observable<ApiOne<Categories>> {
    return this.httpClient.get<ApiOne<Categories>>(
      environment.baseUrl + `categories/${categoryId}`,
    );
  }

  getProductsByCategory(categoryId: string): Observable<ApiList<CategoryProduct>> {
    return this.httpClient.get<ApiList<CategoryProduct>>(environment.baseUrl + 'products', {
      params: { 'category[in]': categoryId },
    });
  }
}