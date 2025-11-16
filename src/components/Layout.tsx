import { NavLink, useNavigate } from "@/components/NavLink";
import { Home, Users, ListTodo, LayoutDashboard, LogOut } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { Button } from "@/components/ui/button";
// --- 1. Import our new hook ---
import { useProfile } from "@/contexts/ProfileContext";
import { Badge } from "@/components/ui/badge";

// --- 2. No more props needed! ---
export const Layout = ({ children }: { children: React.ReactNode }) => {
  const navigate = useNavigate();
  // --- 3. Get the profile data directly from the context ---
  const { profile } = useProfile();

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/login"); // Navigate to login on logout
  };

  return (
    <div className="min-h-screen bg-gradient-hero">
      
      {/* --- 4. NEW: Top Stats Bar (as you requested) --- */}
      {profile && (
        <header className="sticky top-0 z-40 w-full bg-card/80 backdrop-blur-sm border-b">
          <div className="max-w-7xl mx-auto flex items-center h-16 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 bg-gradient-primary rounded-xl flex items-center justify-center text-xl font-bold text-primary-foreground">
                SC
              </div>
              <span className="text-xl font-bold bg-gradient-primary bg-clip-text text-transparent hidden sm:inline">
                StudiCircle
              </span>
            </div>
            
            {/* Stats */}
            <div className="flex-1 flex justify-center items-center gap-4 sm:gap-6">
              <Badge variant="secondary" className="px-3 py-1">
                <span className="font-bold mr-1.5">Lvl:</span> {profile.level}
              </Badge>
              <Badge variant="secondary" className="px-3 py-1">
                <span className="font-bold mr-1.5">XP:</span> {profile.xp}
              </Badge>
              <Badge variant="secondary" className="px-3 py-1">
                <span className="font-bold mr-1.5">🔥</span> {profile.streak}
              </Badge>
            </div>
            
            {/* Logout Button */}
            <Button
              variant="ghost"
              size="icon"
              onClick={handleLogout}
              className="text-muted-foreground hover:text-foreground"
            >
              <LogOut className="w-5 h-5" />
              <span className="sr-only">Logout</span>
            </Button>
          </div>
        </header>
      )}

      {/* Main Content: Padding top accounts for new header */}
      <main className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 ${profile ? 'pb-24' : ''}`}>
        {children}
      </main>

      {/* Bottom Navigation (now uses `profile` instead of `session`) */}
      {profile && (
        <nav className="bg-card border-t border-border fixed bottom-0 left-0 right-0 z-50 backdrop-blur-sm bg-card/80">
          <div className="flex justify-around items-center h-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            {/* ... (All NavLink items are unchanged) ... */}
            <NavLink
              to="/"
              className="flex flex-col items-center gap-1 px-3 py-2 rounded-lg text-muted-foreground"
              activeClassName="text-primary"
            >
              <Home className="w-5 h-5" />
              <span className="text-xs font-medium">Home</span>
            </NavLink>
            <NavLink
              to="/rooms"
              className="flex flex-col items-center gap-1 px-3 py-2 rounded-lg text-muted-foreground"
              activeClassName="text-primary"
            >
              <Users className="w-5 h-5" />
              <span className="text-xs font-medium">Rooms</span>
            </NavLink>
            <NavLink
              to="/tasks"
              className="flex flex-col items-center gap-1 px-3 py-2 rounded-lg text-muted-foreground"
              activeClassName="text-primary"
            >
              <ListTodo className="w-5 h-5" />
              <span className="text-xs font-medium">Tasks</span>
            </NavLink>
            <NavLink
              to="/dashboard"
              className="flex flex-col items-center gap-1 px-3 py-2 rounded-lg text-muted-foreground"
              activeClassName="text-primary"
            >
              <LayoutDashboard className="w-5 h-5" />
              <span className="text-xs font-medium">Dashboard</span>
            </NavLink>
          </div>
        </nav>
      )}
    </div>
  );
};