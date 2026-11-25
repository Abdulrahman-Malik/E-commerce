import { Routes } from '@angular/router';
import { authGuard } from './core/guard/auth-guard';
import { CheckoutComponent } from './features/payment/pages/checkout/checkout.component';
import { OrdersComponent } from './features/payment/pages/orders/orders.component';

export const routes: Routes = [
  {
    path: 'home',
    loadComponent: () =>
      import('./features/home/pages/home/home.component').then((m) => m.HomeComponent),
  },
  {
    path: 'brands',
    loadComponent: () =>
      import('./features/brands/pages/brands/brands.component').then((m) => m.BrandsComponent),
  },
  {
    path: 'categories',
    loadComponent: () =>
      import('./features/categories/pages/categories/categories.component').then(
        (m) => m.CategoriesComponent,
      ),
  },
  {
    path: 'category-details/:id',
    loadComponent: () =>
      import('./features/categories/pages/categories-details/categories-details.component').then(
        (m) => m.CategoriesDetailsComponent,
      ),
  },
  {
    path: 'shop',
    loadComponent: () =>
      import('./features/shop/pages/shop/shop.component').then((m) => m.ShopComponent),
  },
  {
    path: 'shop/:id/:slug',
    loadComponent: () =>
      import('./features/shop/pages/shop-details/shop-details.component').then(
        (m) => m.ShopDetailsComponent,
      ),
  },
  {
    path: 'wishlist',
    canActivate:[authGuard],
    loadComponent: () =>
      import('./features/wishlist/pages/wishlist/wishlist.component').then(
        (m) => m.WishlistComponent,
      ),
  },
  {
    path: 'login',
    loadComponent: () =>
      import('./features/auth/pages/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'register',
    loadComponent: () =>
      import('./features/auth/pages/register/register.component').then((m) => m.RegisterComponent),
  },
  {
    path: 'navbar',
    loadComponent: () => import('./layout/navbar/navbar.component').then((m) => m.NavbarComponent),
  },
  {
    path: 'footer',
    loadComponent: () => import('./layout/footer/footer.component').then((m) => m.FooterComponent),
  },
  {
    path: 'cart',
    canActivate:[authGuard],
    loadComponent: () =>
      import('./features/cart/pages/cart/cart.component').then((m) => m.CartComponent),
  },
  {
    path: 'forgetPassword',
    loadComponent: () =>
      import('./features/auth/pages/forgetpassword/forgetpassword.component').then(
        (m) => m.ForgetpasswordComponent,
      ),
  },
  {
    path: 'brand/:id',
    loadComponent: () =>
      import('./features/brands/pages/brand-details/brand-details.component').then(
        (m) => m.BrandDetailsComponent,
      ),
      
  }, 
 {
  path: 'checkOut 1',
  canActivate: [authGuard],
  loadComponent: () =>
    import('./features/payment/pages/checkout/checkout.component')
      .then((m) => m.CheckoutComponent),
},
{
  path: 'orders',
  canActivate: [authGuard],
  loadComponent: () =>
    import('./features/payment/pages/orders/orders.component')
      .then((m) => m.OrdersComponent),
},
  { path: '**', redirectTo: 'home' },
];
