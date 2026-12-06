import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import Header from '../components/Header';
import Sidebar from './Sidebar';
import BottomNav from './BottomNav';

// The tab title for each page (Home keeps the long title from index.html, which search engines read).
const TITLES = {
  '/track': 'Nutrition', '/workout': 'Body', '/water': 'Hydration', '/meditate': 'Mind', '/planner': 'Workout plan',
  '/history': 'History', '/profile/nutrition': 'Goals', '/profile': 'Profile', '/settings': 'Settings',
  '/admin': 'Admin', '/admin/videos': 'Exercise videos', '/terms': 'Terms & disclaimer',
};
const HOME_TITLE = document.title;

export default function Layout({ children }) {
  const { pathname } = useLocation();
  useEffect(() => { document.title = TITLES[pathname] ? `${TITLES[pathname]} · NutriCheck` : HOME_TITLE; }, [pathname]);
  const [collapsed, setCollapsed] = useState(true);

  return (
    <div className="min-h-dvh bg-white text-gray-800 dark:bg-gray-900 dark:text-white transition-colors duration-300 font-sans flex">
      {/* Sidebar */}
      <Sidebar collapsed={collapsed} toggleCollapse={() => setCollapsed(prev => !prev)} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-h-0 min-w-0">
        
        {/* Header */}
        <Header />

        {/* Page Content */}
        <main className="flex-1 px-4 py-6 max-w-2xl mx-auto w-full transition-all duration-300 space-y-6">
          {children}
        </main>

        {/* Footer */}
        <footer className="border-t border-gray-200 pb-[calc(5rem+env(safe-area-inset-bottom))] pt-3 text-center text-xs text-gray-500 dark:border-gray-700 dark:text-gray-400 md:pb-3">
          © {new Date().getFullYear()} NutriCheck · <Link to="/terms" className="underline underline-offset-2 hover:text-blue-600">Terms &amp; disclaimer</Link>
        </footer>

        <BottomNav />

      </div>
    </div>
  );
}

