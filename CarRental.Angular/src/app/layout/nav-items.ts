export interface NavItem {
  path: string;
  labelKey: string;
  icon: 'dashboard' | 'car' | 'calendar' | 'users' | 'chart' | 'settings';
  comingSoon?: boolean;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { path: '/dashboard', labelKey: 'nav.dashboard', icon: 'dashboard' },
  { path: '/vehicles', labelKey: 'nav.vehicles', icon: 'car' },
  { path: '/rentals', labelKey: 'nav.rentals', icon: 'calendar', comingSoon: true },
  { path: '/customers', labelKey: 'nav.customers', icon: 'users', comingSoon: true },
  { path: '/statistics', labelKey: 'nav.statistics', icon: 'chart', comingSoon: true },
  { path: '/settings', labelKey: 'nav.settings', icon: 'settings', comingSoon: true },
];
