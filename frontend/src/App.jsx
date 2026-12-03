
import { Routes, Route } from "react-router-dom";
import AdminLayout from "./components/layouts/AdminLayout";

import Dashboard from "./pages/Dashboard";
import Products from "./pages/Products";
import Sales from "./pages/Sales";
import AIChat from "./pages/AIChat";

function App() {
  return (
    <Routes>
      <Route element={<AdminLayout />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/products" element={<Products />} />
        <Route path="/sales" element={<Sales />} />
        <Route path="/ai-chat" element={<AIChat />} />
      </Route>
    </Routes>
  );
}

export default App;
