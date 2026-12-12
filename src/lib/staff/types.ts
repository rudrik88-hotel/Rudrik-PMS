// ============================================================
// STAFF MANAGEMENT TYPES — StayHub
//
// Role-based access control, employee directory, departments,
// and operational permissions matrix (payroll excluded per spec).
// ============================================================

export type EmploymentType = "FULL_TIME" | "PART_TIME" | "CONTRACT" | "SEASONAL" | "INTERN";
export type EmploymentStatus = "ACTIVE" | "ON_LEAVE" | "SUSPENDED" | "TERMINATED";

export interface StaffDepartment {
  id: string;
  property_id: string;
  name: string;
  department_code: string;
  description?: string | null;
  is_active: boolean;
  member_count?: number;
  created_at?: string;
  updated_at?: string;
}

export interface StaffRole {
  id: string;
  code: string;
  name: string;
  description: string;
  is_system?: boolean;
}

export interface StaffMember {
  id: string;
  property_id: string;
  profile_id?: string | null;
  employee_code: string;
  first_name: string;
  middle_name?: string | null;
  last_name: string;
  display_name?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  emergency_contact_name?: string | null;
  emergency_contact_phone?: string | null;
  department_id?: string | null;
  designation?: string | null;
  employment_type: EmploymentType;
  employment_status: EmploymentStatus;
  joining_date?: string | null;
  leaving_date?: string | null;
  notes?: string | null;
  aadhaar_number?: string | null;
  pan_number?: string | null;
  bank_account_holder_name?: string | null;
  bank_name?: string | null;
  bank_account_number?: string | null;
  bank_ifsc_code?: string | null;
  bank_branch_name?: string | null;
  upi_id?: string | null;
  kyc_updated_at?: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  // Joined relation
  department?: StaffDepartment | null;
  assigned_role?: StaffRole | null;
}

export interface CreateStaffInput {
  property_id: string;
  first_name: string;
  last_name: string;
  employee_code?: string;
  email?: string;
  phone?: string;
  department_id?: string;
  designation?: string;
  employment_type?: EmploymentType;
  role_id?: string;
  notes?: string;
  aadhaar_number?: string;
  pan_number?: string;
  bank_account_holder_name?: string;
  bank_name?: string;
  bank_account_number?: string;
  bank_ifsc_code?: string;
  bank_branch_name?: string;
  upi_id?: string;
}

export interface UpdateStaffInput {
  first_name?: string;
  last_name?: string;
  email?: string;
  phone?: string;
  department_id?: string;
  designation?: string;
  employment_type?: EmploymentType;
  employment_status?: EmploymentStatus;
  is_active?: boolean;
  notes?: string;
  aadhaar_number?: string | null;
  pan_number?: string | null;
  bank_account_holder_name?: string | null;
  bank_name?: string | null;
  bank_account_number?: string | null;
  bank_ifsc_code?: string | null;
  bank_branch_name?: string | null;
  upi_id?: string | null;
}

export interface ModulePermission {
  module: string;
  feature: string;
  description: string;
  allowedRoles: string[]; // Role codes
}

export interface RoleCapability {
  roleCode: string;
  roleName: string;
  department: string;
  summary: string;
  canDo: string[];
  cannotDo: string[];
}

export interface PermissionItem {
  id: string;
  key: string;
  module: string;
  name: string;
  description: string | null;
  permission_type: "MODULE" | "ACTION";
  display_order: number;
}

export interface PropertyRolePermissionRecord {
  id: string;
  property_id: string;
  role_id: string;
  permission_id: string;
  granted: boolean;
}

export interface UpdateMyProfileInput {
  full_name?: string;
  display_name?: string;
  phone?: string | null;
  avatar_url?: string | null;
  address?: string | null;
  emergency_contact_name?: string | null;
  emergency_contact_phone?: string | null;
}

export interface StaffProfileDetails {
  profile: {
    id: string;
    auth_user_id: string;
    full_name: string;
    email: string;
    phone: string | null;
    avatar_url: string | null;
    status: string;
    created_at?: string;
  };
  staff: {
    id: string;
    employee_code: string;
    first_name: string;
    last_name: string;
    display_name: string | null;
    phone: string | null;
    email: string | null;
    address: string | null;
    emergency_contact_name: string | null;
    emergency_contact_phone: string | null;
    department: {
      id: string;
      name: string;
      department_code: string;
    } | null;
    designation: string | null;
    employment_type: EmploymentType;
    employment_status: EmploymentStatus;
    joining_date: string | null;
    is_active: boolean;
    aadhaar_masked?: string | null;
    pan_masked?: string | null;
    bank_account_masked?: string | null;
    bank_account_holder_name?: string | null;
    bank_name?: string | null;
    bank_ifsc_code?: string | null;
    bank_branch_name?: string | null;
    upi_id?: string | null;
    kyc_updated_at?: string | null;
  } | null;
  membership: {
    id: string;
    property_id: string;
    property_name: string;
    role_id: string;
    role_code: string;
    role_name: string;
    role_description: string | null;
    status: string;
  } | null;
  allProperties: Array<{
    property_id: string;
    property_name: string;
    role_code: string;
    role_name: string;
    status: string;
  }>;
  permissions: Array<{
    key: string;
    module: string;
    name: string;
    description: string | null;
    granted: boolean;
  }>;
}

export type AttendanceStatus =
  | "PRESENT"
  | "ABSENT"
  | "LATE"
  | "HALF_DAY"
  | "ON_LEAVE"
  | "WEEK_OFF"
  | "HOLIDAY";

export interface StaffAttendanceRecord {
  id: string;
  property_id: string;
  staff_id: string;
  attendance_date: string;
  check_in_at?: string | null;
  check_out_at?: string | null;
  status: AttendanceStatus;
  source?: string | null;
  notes?: string | null;
  approved_by?: string | null;
  approved_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface MarkAttendanceInput {
  staffId: string;
  attendanceDate: string;
  status: AttendanceStatus;
  checkInTime?: string | null;
  checkOutTime?: string | null;
  notes?: string | null;
}



