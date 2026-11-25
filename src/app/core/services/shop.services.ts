import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment.development';

@Service()
export class ShopServices {

  private readonly httpClient = inject(HttpClient)

getAllProduct():Observable<any>{
  return this.httpClient.get(environment.baseUrl+`products`)
}

getSpecificProduct(productId:string):Observable<any>{
  return this.httpClient.get(environment.baseUrl+`products/${productId}`)
}

}
