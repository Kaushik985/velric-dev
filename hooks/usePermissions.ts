import { useAuth } from "@/hooks/useAuth";
import {
  hasPermission,
  getPermissionsForRole,
  getRoleLabel,
  getRoleDescription,
  type Permission,
  type CompanyRole,
} from "@/utils/permissions";

/**
 * Custom hook for checking user permissions based on their company role
 */
export const usePermissions = () => {
  const { user } = useAuth();

  const userRole = (user?.company_role as CompanyRole) || "viewer";
  const permissions = getPermissionsForRole(userRole);

  const can = (category: keyof Permission, action: string): boolean => {
    return hasPermission(userRole, category, action);
  };

  const canView = (resource: string): boolean => {
    switch (resource) {
      case "candidates":
        return can("candidates", "view");
      case "jobPostings":
        return can("jobPostings", "view");
      case "interviews":
        return can("interviews", "view");
      case "offers":
        return can("offers", "view");
      case "teamManagement":
        return can("teamManagement", "viewMembers");
      case "settings":
        return can("settings", "viewSettings");
      default:
        return false;
    }
  };

  const canEdit = (resource: string): boolean => {
    switch (resource) {
      case "jobPostings":
        return can("jobPostings", "edit");
      case "offers":
        return can("offers", "editDraft");
      case "settings":
        return can("settings", "editSettings");
      default:
        return false;
    }
  };

  const canCreate = (resource: string): boolean => {
    switch (resource) {
      case "jobPostings":
        return can("jobPostings", "create");
      case "offers":
        return can("offers", "createDraft");
      case "interviews":
        return can("interviews", "schedule");
      default:
        return false;
    }
  };

  const getRoleInfo = () => ({
    role: userRole,
    label: getRoleLabel(userRole),
    description: getRoleDescription(userRole),
    isAdmin: userRole === "creator",
    isRecruiter: userRole === "recruiter" || userRole === "creator",
    isManager: userRole === "manager",
    isViewer: userRole === "viewer",
  });

  return {
    userRole,
    permissions,
    can,
    canView,
    canEdit,
    canCreate,
    getRoleInfo,
  };
};
