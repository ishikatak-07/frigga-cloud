import { NavLink, useNavigate } from 'react-router-dom';
import { DoorOpen, CalendarClock, SlidersHorizontal, LogOut } from 'lucide-react';
import { toast } from 'sonner';
import clsx from 'clsx';
import { useAuth } from '../context/AuthContext';
import AiAssistant from './AiAssistant';

function BrandMark() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-8 w-8 items-center justify-center rounded-sm bg-accent text-white">
        <span className="font-display text-lg font-semibold leading-none">R</span>
      </div>
      <span className="font-display text-xl font-medium tracking-tight text-ink">
        Roomline
      </span>
    </div>
  );
}

export default function AppShell({ children }) {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  const navItems = [
    { to: '/rooms', label: 'Rooms', icon: DoorOpen },
    { to: '/bookings', label: 'Bookings', icon: CalendarClock },
    ...(isAdmin ? [{ to: '/admin/rooms', label: 'Manage', icon: SlidersHorizontal }] : []),
  ];

  async function handleLogout() {
    await logout();
    toast.success('Signed out');
    navigate('/login');
  }

  return (
    <div className="min-h-screen bg-canvas text-ink lg:flex">
      <aside className="hidden lg:flex lg:w-60 lg:shrink-0 lg:flex-col lg:border-r lg:border-border lg:bg-surface lg:sticky lg:top-0 lg:h-screen">
        <div className="px-6 py-6 border-b border-border">
          <BrandMark />
        </div>

        <nav aria-label="Primary" className="flex-1 px-3 py-5 space-y-1">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                clsx(
                  'flex min-h-[44px] items-center gap-3 rounded-sm px-3 text-sm font-medium transition-colors duration-150 ease-out',
                  isActive
                    ? 'bg-accent-soft text-accent'
                    : 'text-ink-muted hover:bg-surface-muted hover:text-ink'
                )
              }
            >
              <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />
              <span>{label === 'Manage' ? 'Manage Rooms' : label === 'Bookings' ? 'My Bookings' : label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-border p-4">
          <div className="mb-3 px-1">
            <p className="truncate text-sm font-medium text-ink">{user?.name}</p>
            <p className="truncate text-xs text-ink-muted">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="flex min-h-[44px] w-full items-center gap-2.5 rounded-sm px-3 text-sm font-medium text-ink-muted hover:bg-surface-muted hover:text-ink transition-colors duration-150 cursor-pointer"
          >
            <LogOut className="h-4 w-4" strokeWidth={1.75} />
            Sign out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-surface/95 px-4 backdrop-blur-sm lg:hidden">
          <BrandMark />
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Sign out"
            className="inline-flex h-11 w-11 items-center justify-center rounded-sm text-ink-muted hover:bg-surface-muted hover:text-ink transition-colors duration-150 cursor-pointer"
          >
            <LogOut className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </header>

        <main className="flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-10 lg:py-10 lg:pb-12">
          <div className="mx-auto w-full max-w-5xl">{children}</div>
        </main>

        <nav
          aria-label="Mobile navigation"
          className="fixed bottom-0 left-0 right-0 z-30 flex border-t border-border bg-surface lg:hidden"
        >
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                clsx(
                  'flex flex-1 min-h-[56px] flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors duration-150',
                  isActive ? 'text-accent' : 'text-ink-muted'
                )
              }
            >
              <Icon className="h-5 w-5" strokeWidth={1.75} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <AiAssistant />
      </div>
    </div>
  );
}
