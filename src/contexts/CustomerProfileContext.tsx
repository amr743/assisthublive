import { createContext, useContext, useState, useCallback, ReactNode } from 'react';

interface CustomerProfileContextType {
  openCustomerId: string | null;
  isMinimized: boolean;
  openCustomerProfile: (id: string) => void;
  closeCustomerProfile: () => void;
  toggleMinimize: () => void;
}

const CustomerProfileContext = createContext<CustomerProfileContextType>({
  openCustomerId: null,
  isMinimized: false,
  openCustomerProfile: () => {},
  closeCustomerProfile: () => {},
  toggleMinimize: () => {},
});

export function CustomerProfileProvider({ children }: { children: ReactNode }) {
  const [openCustomerId, setOpenCustomerId] = useState<string | null>(null);
  const [isMinimized, setIsMinimized] = useState(false);

  const openCustomerProfile = useCallback((id: string) => {
    setOpenCustomerId(id);
    setIsMinimized(false);
  }, []);

  const closeCustomerProfile = useCallback(() => {
    setOpenCustomerId(null);
    setIsMinimized(false);
  }, []);

  const toggleMinimize = useCallback(() => {
    setIsMinimized(prev => !prev);
  }, []);

  return (
    <CustomerProfileContext.Provider value={{ openCustomerId, isMinimized, openCustomerProfile, closeCustomerProfile, toggleMinimize }}>
      {children}
    </CustomerProfileContext.Provider>
  );
}

export function useCustomerProfile() {
  return useContext(CustomerProfileContext);
}
