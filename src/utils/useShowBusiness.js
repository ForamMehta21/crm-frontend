import { useSelector } from 'react-redux';
import { isSuperAdmin } from './roles';

// True when the super admin is viewing all businesses: lists then show which business a row belongs to
const useShowBusiness = () => {
  const { admin, activeTenantId } = useSelector((state) => state.auth);
  return isSuperAdmin(admin) && !activeTenantId;
};

export default useShowBusiness;
