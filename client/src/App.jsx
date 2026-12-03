
import { BrowserRouter, Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import Landing from './pages/Landing';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Dashboard from './pages/Dashboard';
import Wizard from './pages/Wizard';
import Review from './pages/Review';
import Admin from './pages/Admin';
import { useAuth } from './context/AuthContext';

function ProtectedRoute() {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <Outlet />;
}

export default function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen bg-[#0B1020] text-[#E5E9F5]">
        <Navbar />

        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />

            {/* Protected Routes */}
            <Route element={<ProtectedRoute />}>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/build" element={<Wizard />} />
              <Route path="/build/review" element={<Review />} />
              <Route path="/build/:id" element={<Wizard />} />
              <Route path="/admin" element={<Admin />} />
            </Route>

            {/* Fallback Route */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
