export class ApprovalDto {
  id: number;
  book: { 
    id: number; 
    title: string; 
    version: string;
  };
  teacher: { 
    id: number; 
    name: string; 
    department?: string;
  };
  course?: { 
    id: number; 
    code: string;
  };
  status: 'PENDING';
  submitted_at: Date | string;
  indicators: { 
    copyright_flag?: boolean; 
    is_new_book?: boolean; 
    replaces_version?: string;
  };
  change_log?: string;
}

export class TagDto {
  id: number;
  name: string;
  type: 'subject' | 'skill' | 'level';
  description?: string;
  usage_count: number;
  status: 'active' | 'deprecated';
}

export class CategoryDto {
  id: number;
  name: string;
  parent_id?: number;
  children?: CategoryDto[];
}

export class StaffMemberDto {
  id: number;
  full_name: string;
  email: string;
  lecturer_code: string;
  is_admin: boolean;
  books_count: number;
  courses_count: number;
}

export class AuditLogDto {
  id: number;
  staff_id: number;
  staff_name: string;
  action: string;
  resource_type: string;
  resource_id: number;
  timestamp: Date;
  details?: any;
}

