/**
 * Company Role Permissions System
 * Defines what each role can do in the recruiter dashboard
 */

export type CompanyRole = "creator" | "recruiter" | "manager" | "viewer";

export interface Permission {
  candidates: {
    view: boolean;
    addToPipeline: boolean;
    moveStages: boolean;
    reject: boolean;
    hold: boolean;
    viewScores: boolean;
    addNotes: boolean;
  };
  jobPostings: {
    create: boolean;
    edit: boolean;
    close: boolean;
    view: boolean;
  };
  interviews: {
    schedule: boolean;
    reschedule: boolean;
    cancel: boolean;
    submitScorecard: boolean;
    addFeedback: boolean;
    view: boolean;
    export: boolean;
  };
  offers: {
    createDraft: boolean;
    editDraft: boolean;
    approve: boolean;
    view: boolean;
  };
  teamManagement: {
    viewMembers: boolean;
    assignRoles: boolean;
    removeUsers: boolean;
    transferOwnership: boolean;
    approveMemberRequests: boolean;
  };
  settings: {
    viewSettings: boolean;
    editSettings: boolean;
    accessCode: boolean;
  };
  messaging: {
    view: boolean;
    send: boolean;
  };
}

export const rolePermissions: Record<CompanyRole, Permission> = {
  creator: {
    candidates: {
      view: true,
      addToPipeline: true,
      moveStages: true,
      reject: true,
      hold: true,
      viewScores: true,
      addNotes: true,
    },
    jobPostings: {
      create: true,
      edit: true,
      close: true,
      view: true,
    },
    interviews: {
      schedule: true,
      reschedule: true,
      cancel: true,
      submitScorecard: true,
      addFeedback: true,
      view: true,
      export: true,
    },
    offers: {
      createDraft: true,
      editDraft: true,
      approve: true,
      view: true,
    },
    teamManagement: {
      viewMembers: true,
      assignRoles: true,
      removeUsers: true,
      transferOwnership: true,
      approveMemberRequests: true,
    },
    settings: {
      viewSettings: true,
      editSettings: true,
      accessCode: true,
    },
    messaging: {
      view: true,
      send: true,
    },
  },
  recruiter: {
    candidates: {
      view: true,
      addToPipeline: true,
      moveStages: true,
      reject: true,
      hold: true,
      viewScores: true,
      addNotes: true,
    },
    jobPostings: {
      create: true,
      edit: true,
      close: true,
      view: true,
    },
    interviews: {
      schedule: true,
      reschedule: true,
      cancel: true,
      submitScorecard: true,
      addFeedback: true,
      view: true,
      export: true,
    },
    offers: {
      createDraft: true,
      editDraft: true,
      approve: false,
      view: true,
    },
    teamManagement: {
      viewMembers: false,
      assignRoles: false,
      removeUsers: false,
      transferOwnership: false,
      approveMemberRequests: false,
    },
    settings: {
      viewSettings: false,
      editSettings: false,
      accessCode: false,
    },
    messaging: {
      view: true,
      send: true,
    },
  },
  manager: {
    candidates: {
      view: true,
      addToPipeline: false,
      moveStages: false,
      reject: false,
      hold: false,
      viewScores: true,
      addNotes: true,
    },
    jobPostings: {
      create: false,
      edit: false,
      close: false,
      view: false,
    },
    interviews: {
      schedule: false,
      reschedule: false,
      cancel: false,
      submitScorecard: true,
      addFeedback: true,
      view: true,
      export: false,
    },
    offers: {
      createDraft: false,
      editDraft: false,
      approve: false,
      view: true,
    },
    teamManagement: {
      viewMembers: false,
      assignRoles: false,
      removeUsers: false,
      transferOwnership: false,
      approveMemberRequests: false,
    },
    settings: {
      viewSettings: false,
      editSettings: false,
      accessCode: false,
    },
    messaging: {
      view: true,
      send: true,
    },
  },
  viewer: {
    candidates: {
      view: true,
      addToPipeline: false,
      moveStages: false,
      reject: false,
      hold: false,
      viewScores: false,
      addNotes: false,
    },
    jobPostings: {
      create: false,
      edit: false,
      close: false,
      view: false,
    },
    interviews: {
      schedule: false,
      reschedule: false,
      cancel: false,
      submitScorecard: false,
      addFeedback: false,
      view: false,
      export: false,
    },
    offers: {
      createDraft: false,
      editDraft: false,
      approve: false,
      view: false,
    },
    teamManagement: {
      viewMembers: false,
      assignRoles: false,
      removeUsers: false,
      transferOwnership: false,
      approveMemberRequests: false,
    },
    settings: {
      viewSettings: false,
      editSettings: false,
      accessCode: false,
    },
    messaging: {
      view: true,
      send: false, // Viewers can only read messages, not send
    },
  },
};

/**
 * Get permissions for a specific role
 */
export const getPermissionsForRole = (role: CompanyRole | string | null | undefined): Permission => {
  if (!role || !Object.keys(rolePermissions).includes(role)) {
    return rolePermissions.viewer; // Default to viewer (most restrictive)
  }
  return rolePermissions[role as CompanyRole];
};

/**
 * Check if a user has a specific permission
 */
export const hasPermission = (
  role: CompanyRole | string | null | undefined,
  category: keyof Permission,
  action: string
): boolean => {
  const permissions = getPermissionsForRole(role);
  const categoryPermissions = permissions[category];
  
  if (categoryPermissions && typeof categoryPermissions === "object") {
    return (categoryPermissions as any)[action] ?? false;
  }
  
  return false;
};

/**
 * Get role label for display
 */
export const getRoleLabel = (role: CompanyRole | string | null | undefined): string => {
  const labels: Record<string, string> = {
    creator: "Owner/Admin",
    recruiter: "Recruiter",
    manager: "Hiring Manager",
    viewer: "Viewer",
  };
  return labels[role ?? "viewer"] ?? "Viewer";
};

/**
 * Get role description
 */
export const getRoleDescription = (role: CompanyRole | string | null | undefined): string => {
  const descriptions: Record<string, string> = {
    creator: "Full access — can manage company settings, team members, and all operations",
    recruiter: "Can post jobs, review candidates, manage interviews, and create offers",
    manager: "Can review assigned candidates and provide interview feedback",
    viewer: "Can view candidates and reports but cannot take actions",
  };
  return descriptions[role ?? "viewer"] ?? "Limited access";
};
