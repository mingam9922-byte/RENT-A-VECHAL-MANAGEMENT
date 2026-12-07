import { useState } from 'react';
import { PanelLeft } from 'lucide-react';
import Navbar from './Navbar';
import Sidebar from './Sidebar';
import Footer from './Footer';
import { useAuth } from '../../context/AuthContext';
import { ROLES } from '../../utils/constants';

export default function DashboardLayout({ role: explicitRole, children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { role: authRole } = useAuth();
  const activeRole = explicitRole || authRole || ROLES.CUSTOMER;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Navbar />

      <div className="flex flex-1">
        <Sidebar role={activeRole} isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-center justify-between border-b border-border bg-surface px-4 py-2.5 lg:hidden">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="inline-flex items-center gap-2 rounded-sm border border-border bg-background px-3 py-1.5 text-sm font-medium text-text-dark"
            >
              <PanelLeft className="h-4 w-4 text-primary" aria-hidden="true" />
              Portal Menu
            </button>
            <span className="text-xs font-medium text-text-muted">{activeRole}</span>
          </div>

          <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
        </div>
      </div>

      <Footer />
    </div>
  );
}
