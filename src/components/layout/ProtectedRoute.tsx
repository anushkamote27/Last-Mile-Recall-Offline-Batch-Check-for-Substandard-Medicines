import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useVendor } from '../../context/VendorContext.tsx';

export const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { db } = useVendor();
  const location = useLocation();

  if (!db.isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  return <>{children}</>;
};
