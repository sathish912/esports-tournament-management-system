import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { Trophy, LogOut, LayoutDashboard, Settings } from 'lucide-react';

const Navbar = () => {
  const { user, logout } = useAuth();

  return (
    <nav className="bg-gray-800 border-b border-gray-700">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          <Link to="/" className="flex items-center space-x-2 text-white hover:text-indigo-400 transition">
            <Trophy className="w-8 h-8 text-indigo-500" />
            <span className="font-bold text-xl tracking-tight">ETMS</span>
          </Link>

          <div className="flex items-center space-x-4">
            <Link to="/leaderboard" className="text-gray-300 hover:text-white transition">Leaderboard</Link>
            
            {user ? (
              <>
                <Link to="/" className="text-gray-300 hover:text-white transition flex items-center space-x-1">
                  <LayoutDashboard className="w-4 h-4" />
                  <span>Dashboard</span>
                </Link>
                {user.role === 'admin' && (
                  <Link to="/admin" className="text-gray-300 hover:text-white transition flex items-center space-x-1">
                    <Settings className="w-4 h-4" />
                    <span>Admin</span>
                  </Link>
                )}
                <div className="flex items-center space-x-4 ml-4 pl-4 border-l border-gray-700">
                  <span className="text-sm text-gray-400">Hi, {user.name}</span>
                  <button 
                    onClick={logout}
                    className="flex items-center space-x-1 text-red-400 hover:text-red-300 transition"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Logout</span>
                  </button>
                </div>
              </>
            ) : (
              <div className="space-x-4">
                <Link to="/login" className="text-gray-300 hover:text-white transition">Login</Link>
                <Link to="/register" className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg transition font-medium">
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
