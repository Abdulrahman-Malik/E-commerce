import { Component, inject, OnInit, signal } from '@angular/core';
import { SectionTitleComponent } from '../../../../../../shared/ui/section-title/section-title.component';
import { ShopServices } from '../../../../../../core/services/shop.services';
import { CurrencyPipe } from '@angular/common';
import { CardComponent } from '../../../../../../shared/ui/card/card.component';

@Component({
  imports: [SectionTitleComponent ,CurrencyPipe ,CardComponent],
  selector: 'app-product-section',
  styleUrl: './product-section.component.css',
  templateUrl: './product-section.component.html',
})
export class ProductSectionComponent implements OnInit{
  private readonly shopServices = inject(ShopServices)
 allProduct = signal<Product[]>([])
ngOnInit(): void {
  this.getAllProductData()
}



  getAllProductData():void{
    this.shopServices.getAllProduct().subscribe({
      next:(res)=>{
   console.log(res.data)
   this.allProduct.set(res.data)
      }
    })
  }
}
