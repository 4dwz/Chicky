import { createContext, useContext } from 'react';

export const DemoPanelContext = createContext<{ open: () => void }>({ open: () => {} });

export function useDemoPanel() {
  return useContext(DemoPanelContext);
}

/** Quick logins for the demo. All demo passwords are 1234. */
export const DEMO_ROLES = [
  { key: 'owner', username: 'owner', icon: 'crown-outline', label: 'role_owner' },
  { key: 'manager', username: 'rami', icon: 'account-tie', label: 'role_manager' },
  { key: 'pizza', username: 'yousef', icon: 'pizza', label: 'rolePizza' },
  { key: 'dining', username: 'omar', icon: 'table-chair', label: 'roleDining' },
  { key: 'warehouse', username: 'samer', icon: 'truck-delivery-outline', label: 'role_warehouse' },
] as const;
