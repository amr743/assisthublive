import { createContext, useContext, useState, useCallback, ReactNode } from 'react';

interface CustomerProfileContextType {
  openCustomerId: string | null;
  openCustomerProfile: (id: string) => void;
  closeCustomerProfile: () => void;
}

const CustomerProfileContext = createContext<CustomerProfileContextType>({
  openCustomerId: null,
  openCustomerProfile: () => {},
  closeCustomerProfile: () => {},
});

export function CustomerProfileProvider({ children }: { children: ReactNode }) {
  const [openCustomerId, setOpenCustomerId] = useState<string | null>(null);

  const openCustomerProfile = useCallback((id: string) => {
    setOpenCustomerId(id);
  }, []);

  const closeCustomerProfile = useCallback(() => {
    setOpenCustomerId(null);
  }, []);

  return (
    <CustomerProfileContext.Provider value={{ openCustomerId, openCustomerProfile, closeCustomerProfile }}>
      {children}
    </CustomerProfileContext.Provider>
  );
}

export function useCustomerProfile() {
  return useContext(CustomerProfileContext);
}
