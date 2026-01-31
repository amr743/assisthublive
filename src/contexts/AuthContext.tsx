import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, UserRole, getCurrentUser, setCurrentUserRole, mockUsers } from '@/data/mockData';

interface AuthContextType {
  user: User | null;
  role: UserRole;
  setRole: (role: UserRole) => void;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRoleState] = useState<UserRole>('agent');

  useEffect(() => {
    const currentUser = getCurrentUser();
    setUser(currentUser);
    setRoleState(currentUser.role);
  }, []);

  const setRole = (newRole: UserRole) => {
    setCurrentUserRole(newRole);
    const userMap: Record<UserRole, User> = {
      manager: mockUsers[0],
      team_leader: mockUsers[1],
      agent: mockUsers[3]
    };
    setUser(userMap[newRole]);
    setRoleState(newRole);
  };

  return (
    <AuthContext.Provider value={{ user, role, setRole, isAuthenticated: !!user }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};
