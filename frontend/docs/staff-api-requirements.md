## Staff (Teacher/Admin) — API Requirements (Frontend reference only)

This document defines the **expected** endpoints and payload shapes for the Staff UI.  
Do **not** implement backend here.

### Auth / Current User

- **GET** `/users/me`
- **Response**

```json
{
  "id": 2,
  "university_id": "001585",
  "full_name": "Nguyễn Văn A",
  "email": "nguyenvana@university.edu.vn",
  "role": "STAFF",
  "isAdmin": false
}
```

### Staff Dashboard

- **GET** `/staff/dashboard/widgets`
- **Response**

```json
{
  "my_courses": 2,
  "my_books": 3,
  "my_feedback": 5,
  "pending_approvals": 2,
  "system_alerts": 1,
  "recently_published": 5,
  "department_reports": 3
}
```

### Courses

- **GET** `/staff/courses?tab=CURRENT|UPCOMING|ARCHIVED`
- **Response** `StaffCourse[]`

```json
[
  {
    "id": 1,
    "course_code": "CT224",
    "course_name": "Data Mining",
    "semester": "1",
    "academic_year": "2024-2025",
    "enrolled_students": 62,
    "assigned_books": 3,
    "instructors": ["Nguyễn Văn A"]
  }
]
```

### Course Detail (modal data)

- **GET** `/staff/courses/:id`
- **Response**

```json
{
  "course": { "id": 1, "course_code": "CT224", "course_name": "Data Mining", "semester": "1", "academic_year": "2024-2025" },
  "instructors": ["Nguyễn Văn A"],
  "sections": {
    "required": [{ "book_id": 11, "version": "v2" }],
    "supplementary": [],
    "references": []
  },
  "instructions": "Students must read Chapter 3 before Week 5.",
  "access_rules": [{ "rule_id": 1 }]
}
```

### Books (My Books)

- **GET** `/staff/books`
- **Response** `StaffBook[]`

```json
[
  {
    "id": 11,
    "title": "Data Mining Concepts",
    "author": "Nguyễn Văn A",
    "tags": ["data-mining", "ml"],
    "version": "v2",
    "approval_status": "PENDING",
    "last_updated": "2026-01-28T00:00:00.000Z",
    "courses_used_in": [{ "id": 1, "course_code": "CT224" }],
    "price_vnd": 0,
    "download_count": 1240,
    "visibility": "COURSE"
  }
]
```

### Create Book (draft)

- **POST** `/staff/books`
- **Request**

```json
{
  "title": "Intro to Java",
  "author": "Nguyễn Văn A",
  "tags": ["java", "oop"],
  "type": "MAIN",
  "price_vnd": 0
}
```

- **Error constraint**: never accept a blank/empty book.

### Submit Book for Approval

- **POST** `/staff/books/:id/submit`
- **Request**

```json
{ "change_log": "Fixed typo in Chapter 3" }
```

### Global Library (Teacher adopts other teacher’s book)

- **GET** `/staff/global-library`
- **Response** `StaffBook[]` (read-only)

- **POST** `/staff/courses/:courseId/adopt`
- **Request**

```json
{
  "book_id": 13,
  "section": "REQUIRED",
  "version": "v3"
}
```

### Analytics

- **GET** `/staff/analytics`
- **Response**

```json
{
  "most_accessed": [{ "book_id": 12, "title": "Intro to Java", "count": 8032 }],
  "least_accessed": [{ "book_id": 11, "title": "Data Mining Concepts", "count": 1240 }],
  "weekly_trends": [{ "week_label": "W1", "accesses": 340 }]
}
```

## Admin-only

### Publishing Approvals

- **GET** `/admin/approvals`
- **POST** `/admin/approvals/:id/approve`
- **POST** `/admin/approvals/:id/reject` `{ "reason": "..." }`
- **POST** `/admin/approvals/:id/request-changes` `{ "message": "..." }`
- **POST** `/admin/approvals/batch-approve` `{ "ids": [1,2,3], "note": "..." }`

### Tag/Category Management

- **GET** `/admin/tags`
- **POST** `/admin/tags`
- **PATCH** `/admin/tags/:id`
- **POST** `/admin/tags/merge` `{ "from": "ML-basic", "to": "machine-learning" }`
- **POST** `/admin/tags/:id/deprecate`

### Staff Permission Management

- **GET** `/admin/staff`
- **POST** `/admin/staff/:id/promote`
- **POST** `/admin/staff/:id/revoke`
- **POST** `/admin/staff/:id/suspend`
- **POST** `/admin/staff/:id/transfer-ownership` `{ "from_staff_id": 2, "to_staff_id": 3, "book_ids": [11,12] }`

### Audit Logs

- **GET** `/admin/audit-logs?staff=&action=&from=&to=`
- **GET** `/admin/audit-logs/:id`
- **GET** `/admin/audit-logs/export?format=csv|pdf`


