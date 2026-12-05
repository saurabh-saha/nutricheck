import { useState, useEffect } from 'react';
import Header from '../components/Header';
import Sidebar from './Sidebar';
import BottomNav from './BottomNav';

export default function Layout({ children }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(true);

  // Esc closes the phone menu.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e) => { if (e.key === 'Escape') setMenuOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  return (
    <div className="min-h-dvh bg-white text-gray-800 dark:bg-gray-900 dark:text-white transition-colors duration-300 font-sans flex">
      {/* Phone: tapping anywhere outside the open menu (the tab bar included) closes it */}
      {menuOpen && <div className="fixed inset-0 z-[45] bg-black/40 md:hidden" onClick={() => setMenuOpen(false)} aria-hidden="true" />}

      {/* Sidebar */}
      <Sidebar
        isOpen={menuOpen}
        onClose={() => setMenuOpen(false)}
        collapsed={collapsed}
        toggleCollapse={() => setCollapsed(prev => !prev)}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-h-0 min-w-0">
        
        {/* Header */}
        <Header onMenuClick={() => setMenuOpen(!menuOpen)} />

        {/* Page Content */}
        <main className="flex-1 px-4 py-6 max-w-2xl mx-auto w-full transition-all duration-300 space-y-6">
          {children}
        </main>

        {/* Footer */}
        <footer className="pt-4 pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-4 border-t border-gray-200 dark:border-gray-700 text-sm text-center text-gray-600 dark:text-gray-400">
          <p>© {new Date().getFullYear()} NutriCheck. Built with 💙</p>
          <p className="mt-1 px-4 text-xs max-w-2xl mx-auto">
            Nutrition values are AI-generated estimates for general information only and are not medical advice.
            Talk to a doctor or registered dietitian before making health decisions.
          </p>
        </footer>

        <BottomNav onMore={() => setMenuOpen(true)} />

      </div>
    </div>
  );
}

