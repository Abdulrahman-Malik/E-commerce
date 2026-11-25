import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SliderComponent } from './components/slider/slider.component';
import { ProductSectionComponent } from './components/product-section/product-section.component';
import { CateogirySectionComponent } from './components/cateogiry-section/cateogiry-section.component';
import { CategoriesDetailsComponent } from '../../../categories/pages/categories-details/categories-details.component';

@Component({
  imports: [SliderComponent, ProductSectionComponent, CateogirySectionComponent, CategoriesDetailsComponent],
  selector: 'app-home',
  styleUrl: './home.component.css',
  templateUrl: './home.component.html',
})
export class HomeComponent {}
