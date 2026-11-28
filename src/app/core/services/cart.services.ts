
import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment.development';

@Injectable({
  providedIn: 'root',
})
export class CartServices {
  private readonly httpClient = inject(HttpClient);
  private readonly baseUrl = `${environment.baseUrl}cart`;

  // إضافة كل المنتجات إلى السلة
  addAllProductToCart(productId: string): Observable<any> {
    return this.httpClient.post(this.baseUrl, {
      productId,
    });
  }

  // تعديل كمية منتج في السلة
  updateToCart(productId: string, count: number): Observable<any> {
    return this.httpClient.put(`${this.baseUrl}/${productId}`, {
      count,
    });
  }

  // جلب منتجات السلة الخاصة بالمستخدم
  getLoggedProductToCart(): Observable<any> {
    return this.httpClient.get(this.baseUrl);
  }

  // حذف منتج محدد من السلة
  removeSpecificCartItem(productId: string): Observable<any> {
    return this.httpClient.delete(`${this.baseUrl}/${productId}`);
  }

  // حذف جميع منتجات السلة
  clearUserCart(): Observable<any> {
    return this.httpClient.delete(this.baseUrl);
  }
}
