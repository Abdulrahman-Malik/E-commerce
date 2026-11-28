import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment.development';

@Service()
export class CheckoutServices {
  private readonly httpClient = inject(HttpClient)
  createCashOrder(cartId:string ,data:object):Observable<any>{
    return this.httpClient.post(environment.baseUrl+`orders/${cartId}` ,data)
  }
  createCheckOut(cartId: string, data: object, returnUrl = window.location.origin): Observable<any> {
  return this.httpClient.post(
    environment.baseUrl + `orders/checkout-session/${cartId}?url=${returnUrl}`, data);
}
}
