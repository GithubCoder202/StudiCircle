import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Layout } from "./components/Layout";
import Home from "./pages/Home";
import Rooms from "./pages/Rooms";
import Tasks from "./pages/Tasks";
import Dashboard from "./pages/Dashboard";
import NotFound from "./pages/NotFound";
import Login from "./pages/Login";
import SignUp from "./pages/SignUp";
// --- 1. Import our new Provider and hook ---
import { ProfileProvider, useProfile } from "./contexts/ProfileContext";

const queryClient = new QueryClient();

// --- 2. Create a new component to handle our protected routes ---
// This component can read from the context
const AppRoutes = () => {
  const { session, loading, profile } = useProfile();

  // Show a loading indicator while session is being fetched
  if (loading) {
    return <div className="flex items-center justify-center h-screen">Loading...</div>;
  }

  // --- This is the same logic as before, but using the context ---
  return (
    <Layout>
      <Routes>
        {/* Protected Routes */}
        <Route 
          path="/" 
          element={!session ? <Navigate to="/login" /> : <Home />} 
        />
        <Route 
          path="/rooms" 
          element={!session ? <Navigate to="/login" /> : <Rooms />} 
        />
        <Route 
          path="/tasks" 
          element={!session ? <Navigate to="/login" /> : <Tasks />} 
        />
        <Route 
          path="/dashboard" 
          element={!session ? <Navigate to="/login" /> : <Dashboard />} 
        />

        {/* Public Routes */}
        <Route 
          path="/login" 
          element={session ? <Navigate to="/" /> : <Login />} 
        />
        <Route 
          path="/signup" 
          element={session ? <Navigate to="/" /> : <SignUp />} 
        />
        
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Layout>
  );
};

const App = () => {
  // --- 3. App.tsx is now super clean! ---
  // It just provides the context and sets up the router.
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <ProfileProvider>
            <AppRoutes />
          </ProfileProvider>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;