import { HttpClient, HttpHandler } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment.development';
import { observableToBeFn } from 'rxjs/internal/testing/TestScheduler';

@Service()
export class CartServices {
  private readonly httpClient = inject(HttpClient)
  addAllProductToCart(productId:string):Observable<any>{
    return this.httpClient.post(environment.baseUrl +`cart`,{
    productId: productId
})
  }
  updateToCart(productId:string , count:number):Observable<any>{
    return this.httpClient.put(environment.baseUrl+`cart/${productId}`,{
    count:count
})
  }
 getLoggedProductToCart():Observable<any>{
    return this.httpClient.get(environment.baseUrl+`cart`)
  }
  removeSpecificCartItem(productId:string):Observable<any>{
    return this.httpClient.delete(environment.baseUrl+`cart/${productId}`)
  }
  clearUserCart():Observable<any>{
    return this.httpClient.delete(environment.baseUrl+`cart`)
  }
}
