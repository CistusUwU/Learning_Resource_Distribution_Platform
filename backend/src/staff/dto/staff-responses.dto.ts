export class DashboardWidgetsDto {
  my_courses: number;
  my_books: number;
  pending_approvals: number;
  system_alerts: number;
  recently_published: number;
  department_reports: number;
}

export class StaffCourseDto {
  id: number;
  course_code: string;
  course_name: string;
  semester: string;
  academic_year: string;
  enrolled_students: number;
  assigned_books: number;
  instructors: string[];
}

export class CourseDetailDto {
  course: {
    id: number;
    course_code: string;
    course_name: string;
    semester: string;
    academic_year: string;
  };
  instructors: string[];
  sections: {
    required: Array<{ book_id: number; version: string }>;
    supplementary: Array<{ book_id: number; version: string }>;
    references: Array<{ book_id: number; version: string }>;
  };
  instructions: string;
  access_rules: Array<{ rule_id: number }>;
}

export class VersionHistoryDto {
  version_number: string;
  status: string;
  change_log?: string;
  submitted_at?: Date;
  reviewed_at?: Date;
  rejection_reason?: string;
}

export class StaffBookDto {
  id: number;
  title: string;
  author: string;
  tags: string[];
  version: string;
  approval_status: string;
  last_updated: Date;
  courses_used_in: Array<{ id: number; course_code: string }>;
  price_vnd: number;
  download_count: number;
  visibility: string;
  is_archived?: boolean;
  rejection_reason?: string;
  approval_conditions?: string;
  description?: string;
  file_url?: string;
  cover_image?: string;
  version_history?: VersionHistoryDto[];
}

export class AnalyticsDto {
  most_accessed: Array<{ book_id: number; title: string; count: number }>;
  least_accessed: Array<{ book_id: number; title: string; count: number }>;
  weekly_trends: Array<{ week_label: string; accesses: number }>;
}

