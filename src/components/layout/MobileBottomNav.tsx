import { NavLink, useLocation } from 'react-router-dom';
import { Home, Calendar, Users, MessageSquare, Menu } from 'lucide-react';
import { useSidebar } from '@/components/ui/sidebar';
import { cn } from '@/lib/utils';

const items = [
  { to: '/', icon: Home, label: 'Home', match: (p: string) => p === '/' || p === '/index' },
  { to: '/planner', icon: Calendar, label: 'Planner', match: (p: string) => p.startsWith('/planner') },
  { to: '/my-customers', icon: Users, label: 'Customers', match: (p: string) => p.startsWith('/my-customers') || p.startsWith('/customer') },
  { to: '/team-chat', icon: MessageSquare, label: 'Chat', match: (p: string) => p.startsWith('/team-chat') },
];

export function MobileBottomNav() {
  const { pathname } = useLocation();
  const { setOpenMobile } = useSidebar();

  return (
    <nav
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-card/95 backdrop-blur border-t border-border shadow-lg"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <ul className="grid grid-cols-5 h-14">
        {items.map((item) => {
          const active = item.match(pathname);
          const Icon = item.icon;
          return (
            <li key={item.to}>
              <NavLink
                to={item.to}
                className={cn(
                  'flex flex-col items-center justify-center h-full gap-0.5 text-[10px] font-medium transition-colors',
                  active ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <Icon className={cn('h-5 w-5', active && 'fill-primary/10')} />
                <span>{item.label}</span>
              </NavLink>
            </li>
          );
        })}
        <li>
          <button
            onClick={() => setOpenMobile(true)}
            className="flex flex-col items-center justify-center h-full w-full gap-0.5 text-[10px] font-medium text-muted-foreground hover:text-foreground"
          >
            <Menu className="h-5 w-5" />
            <span>More</span>
          </button>
        </li>
      </ul>
    </nav>
  );
}
