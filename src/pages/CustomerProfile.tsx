import { useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useCustomerProfile } from '@/contexts/CustomerProfileContext';

export default function CustomerProfile() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { openCustomerProfile } = useCustomerProfile();

  useEffect(() => {
    if (id) {
      openCustomerProfile(id);
      navigate('/', { replace: true });
    }
  }, [id, openCustomerProfile, navigate]);

  return null;
}
