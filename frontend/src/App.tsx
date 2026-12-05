import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ChatWidget } from './components/ChatWidget';
import { Header } from './components/Header';
import { InteractiveBackground } from './components/InteractiveBackground';
import { CartProvider } from './context/CartContext';
import { LanguageProvider } from './context/LanguageContext';
import { AdminOrdersPage } from './pages/AdminOrders';
import { AdminProductsPage } from './pages/AdminProducts';
import { CartPage } from './pages/Cart';
import { CheckoutPage } from './pages/Checkout';
import { ConfirmationPage } from './pages/Confirmation';
import { HomePage } from './pages/Home';
import { OrderLookupPage } from './pages/OrderLookup';
import { ProductPage } from './pages/Product';

export function App() {
  return (
    <BrowserRouter>
      <LanguageProvider>
        <CartProvider>
          <InteractiveBackground />
          <div className="app-shell">
            <Header />
            <main id="main-content" className="main-content">
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/products/:id" element={<ProductPage />} />
                <Route path="/cart" element={<CartPage />} />
                <Route path="/checkout" element={<CheckoutPage />} />
                <Route path="/orders/lookup" element={<OrderLookupPage />} />
                <Route path="/orders/:orderCode" element={<ConfirmationPage />} />
                <Route path="/admin" element={<Navigate to="/admin/products" replace />} />
                <Route path="/admin/products" element={<AdminProductsPage />} />
                <Route path="/admin/orders" element={<AdminOrdersPage />} />
              </Routes>
            </main>
          </div>
          <ChatWidget />
        </CartProvider>
      </LanguageProvider>
    </BrowserRouter>
  );
}

export default App;
