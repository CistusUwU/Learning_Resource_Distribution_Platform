import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const PASSWORD_HASH = bcrypt.hashSync('password123', 10);

async function main() {
  console.log('🌱 Starting seed...');

  // 1. Majors
  const majors = await Promise.all([
    prisma.major.upsert({
      where: { major_code: 'CNTT' },
      update: {},
      create: {
        major_code: 'CNTT',
        major_name: 'Công nghệ thông tin',
        description: 'Ngành Công nghệ thông tin',
        faculty: 'Khoa Công nghệ',
        is_active: true,
      },
    }),
    prisma.major.upsert({
      where: { major_code: 'KT' },
      update: {},
      create: {
        major_code: 'KT',
        major_name: 'Kế toán',
        description: 'Ngành Kế toán',
        faculty: 'Khoa Kinh tế',
        is_active: true,
      },
    }),
    prisma.major.upsert({
      where: { major_code: 'QTKD' },
      update: {},
      create: {
        major_code: 'QTKD',
        major_name: 'Quản trị kinh doanh',
        description: 'Ngành Quản trị kinh doanh',
        faculty: 'Khoa Kinh tế',
        is_active: true,
      },
    }),
  ]);
  console.log('✅ Majors created:', majors.length);

  const [majorCNTT, majorKT, majorQTKD] = majors;

  // 2. Admin (single admin, password: password123)
  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@school.edu.vn' },
    update: { password_hash: PASSWORD_HASH },
    create: {
      email: 'admin@school.edu.vn',
      password_hash: PASSWORD_HASH,
      is_active: true,
    },
  });

  await prisma.lecturer.upsert({
    where: { lecturer_code: 'ADMIN001' },
    update: { is_admin: true },
    create: {
      user_id: adminUser.user_id,
      lecturer_code: 'ADMIN001',
      full_name: 'Quản trị viên hệ thống',
      major_id: majorCNTT.major_id,
      title: 'Quản trị viên',
      is_admin: true,
    },
  });
  console.log('✅ Admin created: admin@school.edu.vn / password123 (lecturer_code: ADMIN001)');

  // 3. Teachers (lecturers)
  const teacher1User = await prisma.user.upsert({
    where: { email: 'gv1@school.edu.vn' },
    update: { password_hash: PASSWORD_HASH },
    create: {
      email: 'gv1@school.edu.vn',
      password_hash: PASSWORD_HASH,
      is_active: true,
    },
  });
  const teacher1 = await prisma.lecturer.upsert({
    where: { lecturer_code: 'GV001' },
    update: {},
    create: {
      user_id: teacher1User.user_id,
      lecturer_code: 'GV001',
      full_name: 'Nguyễn Văn Giảng',
      major_id: majorCNTT.major_id,
      title: 'Giảng viên',
      is_admin: false,
    },
  });

  const teacher2User = await prisma.user.upsert({
    where: { email: 'gv2@school.edu.vn' },
    update: { password_hash: PASSWORD_HASH },
    create: {
      email: 'gv2@school.edu.vn',
      password_hash: PASSWORD_HASH,
      is_active: true,
    },
  });
  const teacher2 = await prisma.lecturer.upsert({
    where: { lecturer_code: 'GV002' },
    update: {},
    create: {
      user_id: teacher2User.user_id,
      lecturer_code: 'GV002',
      full_name: 'Trần Thị Minh',
      major_id: majorKT.major_id,
      title: 'Giảng viên',
      is_admin: false,
    },
  });

  const teacher3User = await prisma.user.upsert({
    where: { email: 'gv3@school.edu.vn' },
    update: { password_hash: PASSWORD_HASH },
    create: {
      email: 'gv3@school.edu.vn',
      password_hash: PASSWORD_HASH,
      is_active: true,
    },
  });
  const teacher3 = await prisma.lecturer.upsert({
    where: { lecturer_code: 'GV003' },
    update: {},
    create: {
      user_id: teacher3User.user_id,
      lecturer_code: 'GV003',
      full_name: 'Lê Hoàng Nam',
      major_id: majorQTKD.major_id,
      title: 'Phó giáo sư',
      is_admin: false,
    },
  });
  console.log('✅ Teachers created: GV001, GV002, GV003 (password: password123)');

  // 4. Students
  const student1User = await prisma.user.upsert({
    where: { email: 'sv001@school.edu.vn' },
    update: { password_hash: PASSWORD_HASH },
    create: {
      email: 'sv001@school.edu.vn',
      password_hash: PASSWORD_HASH,
      is_active: true,
    },
  });
  await prisma.student.upsert({
    where: { student_code: 'SV001' },
    update: {},
    create: {
      user_id: student1User.user_id,
      student_code: 'SV001',
      full_name: 'Nguyễn Văn A',
      major_id: majorCNTT.major_id,
      enrollment_year: 2022,
      class_name: 'CNTT-K22',
    },
  });

  const student2User = await prisma.user.upsert({
    where: { email: 'sv002@school.edu.vn' },
    update: { password_hash: PASSWORD_HASH },
    create: {
      email: 'sv002@school.edu.vn',
      password_hash: PASSWORD_HASH,
      is_active: true,
    },
  });
  await prisma.student.upsert({
    where: { student_code: 'SV002' },
    update: {},
    create: {
      user_id: student2User.user_id,
      student_code: 'SV002',
      full_name: 'Trần Thị B',
      major_id: majorCNTT.major_id,
      enrollment_year: 2023,
      class_name: 'CNTT-K23',
    },
  });

  const student3User = await prisma.user.upsert({
    where: { email: 'sv003@school.edu.vn' },
    update: { password_hash: PASSWORD_HASH },
    create: {
      email: 'sv003@school.edu.vn',
      password_hash: PASSWORD_HASH,
      is_active: true,
    },
  });
  await prisma.student.upsert({
    where: { student_code: 'SV003' },
    update: {},
    create: {
      user_id: student3User.user_id,
      student_code: 'SV003',
      full_name: 'Lê Văn C',
      major_id: majorKT.major_id,
      enrollment_year: 2022,
      class_name: 'KT-K22',
    },
  });

  const student4User = await prisma.user.upsert({
    where: { email: 'sv004@school.edu.vn' },
    update: { password_hash: PASSWORD_HASH },
    create: {
      email: 'sv004@school.edu.vn',
      password_hash: PASSWORD_HASH,
      is_active: true,
    },
  });
  await prisma.student.upsert({
    where: { student_code: 'SV004' },
    update: {},
    create: {
      user_id: student4User.user_id,
      student_code: 'SV004',
      full_name: 'Phạm Thị D',
      major_id: majorQTKD.major_id,
      enrollment_year: 2023,
      class_name: 'QTKD-K23',
    },
  });
  console.log('✅ Students created: SV001–SV004 (password: password123)');

  // 5. Courses
  const course1 = await prisma.course.upsert({
    where: { course_code: 'CS101' },
    update: {},
    create: {
      course_code: 'CS101',
      course_name: 'Lập trình cơ bản',
      lecturer_id: teacher1.user_id,
      major_id: majorCNTT.major_id,
      description: 'Môn học nhập môn lập trình',
      credits: 3,
      semester: 'HK1',
      academic_year: '2024-2025',
    },
  });

  const course2 = await prisma.course.upsert({
    where: { course_code: 'CS201' },
    update: {},
    create: {
      course_code: 'CS201',
      course_name: 'Cơ sở dữ liệu',
      lecturer_id: teacher1.user_id,
      major_id: majorCNTT.major_id,
      description: 'Môn học cơ sở dữ liệu',
      credits: 4,
      semester: 'HK2',
      academic_year: '2024-2025',
    },
  });

  const course3 = await prisma.course.upsert({
    where: { course_code: 'KT101' },
    update: {},
    create: {
      course_code: 'KT101',
      course_name: 'Nguyên lý kế toán',
      lecturer_id: teacher2.user_id,
      major_id: majorKT.major_id,
      description: 'Môn học nguyên lý kế toán',
      credits: 3,
      semester: 'HK1',
      academic_year: '2024-2025',
    },
  });

  const course4 = await prisma.course.upsert({
    where: { course_code: 'QT101' },
    update: {},
    create: {
      course_code: 'QT101',
      course_name: 'Quản trị học',
      lecturer_id: teacher3.user_id,
      major_id: majorQTKD.major_id,
      description: 'Môn học quản trị học',
      credits: 3,
      semester: 'HK1',
      academic_year: '2024-2025',
    },
  });
  console.log('✅ Courses created: CS101, CS201, KT101, QT101');

  // 6. Books (use placeholder file paths - backend serves /uploads/...)
  const book1 =
    (await prisma.book.findFirst({ where: { title: 'Lập trình C cơ bản' } })) ??
    (await prisma.book.create({
      data: {
        title: 'Lập trình C cơ bản',
        description: 'Giáo trình lập trình C cho sinh viên CNTT',
        price: 50000,
        file_url: '/uploads/books/book-1769643861893-532339762.pdf',
        cover_image: '/uploads/covers/cover-1769644548577-614568135.jpg',
        pages: 250,
        language: 'vi',
        approval_status: 'APPROVED',
        visibility: 'COURSE',
      },
    }));

  const book2 =
    (await prisma.book.findFirst({ where: { title: 'Cơ sở dữ liệu' } })) ??
    (await prisma.book.create({
      data: {
        title: 'Cơ sở dữ liệu',
        description: 'Giáo trình cơ sở dữ liệu',
        price: 75000,
        file_url: '/uploads/books/book-1769644019951-909575216.pdf',
        pages: 320,
        language: 'vi',
        approval_status: 'APPROVED',
        visibility: 'COURSE',
      },
    }));

  const book3 =
    (await prisma.book.findFirst({ where: { title: 'Nguyên lý kế toán' } })) ??
    (await prisma.book.create({
      data: {
        title: 'Nguyên lý kế toán',
        description: 'Giáo trình nguyên lý kế toán',
        price: 60000,
        file_url: '/uploads/books/book-1769644510480-346585184.pdf',
        pages: 280,
        language: 'vi',
        approval_status: 'APPROVED',
        visibility: 'COURSE',
      },
    }));

  const book4 =
    (await prisma.book.findFirst({ where: { title: 'Quản trị học đại cương' } })) ??
    (await prisma.book.create({
      data: {
        title: 'Quản trị học đại cương',
        description: 'Giáo trình quản trị học',
        price: 55000,
        file_url: '/uploads/books/book-1769645050033-949267862.pdf',
        pages: 200,
        language: 'vi',
        approval_status: 'APPROVED',
        visibility: 'COURSE',
      },
    }));
  console.log('✅ Books created');

  // 7. Book authors (link lecturers to books)
  await prisma.book_author.upsert({
    where: {
      lecturer_id_book_id: { lecturer_id: teacher1.user_id, book_id: book1.book_id },
    },
    update: {},
    create: {
      lecturer_id: teacher1.user_id,
      book_id: book1.book_id,
      contribution_role: 'Tác giả chính',
    },
  }).catch(() => {});

  await prisma.book_author.create({
    data: {
      lecturer_id: teacher1.user_id,
      book_id: book2.book_id,
      contribution_role: 'Tác giả',
    },
  }).catch(() => {});

  await prisma.book_author.create({
    data: {
      lecturer_id: teacher2.user_id,
      book_id: book3.book_id,
      contribution_role: 'Tác giả',
    },
  }).catch(() => {});

  await prisma.book_author.create({
    data: {
      lecturer_id: teacher3.user_id,
      book_id: book4.book_id,
      contribution_role: 'Tác giả',
    },
  }).catch(() => {});
  console.log('✅ Book authors linked');

  // 8. Book-Major (link books to majors)
  await prisma.book_major.upsert({
    where: {
      book_id_major_id: { book_id: book1.book_id, major_id: majorCNTT.major_id },
    },
    update: {},
    create: { book_id: book1.book_id, major_id: majorCNTT.major_id, is_primary: true },
  }).catch(() => {});

  await prisma.book_major.create({
    data: { book_id: book2.book_id, major_id: majorCNTT.major_id, is_primary: true },
  }).catch(() => {});

  await prisma.book_major.create({
    data: { book_id: book3.book_id, major_id: majorKT.major_id, is_primary: true },
  }).catch(() => {});

  await prisma.book_major.create({
    data: { book_id: book4.book_id, major_id: majorQTKD.major_id, is_primary: true },
  }).catch(() => {});
  console.log('✅ Book-Major linked');

  // 9. Course-Book (link courses to books)
  await prisma.course_book.upsert({
    where: {
      course_id_book_id: { course_id: course1.course_id, book_id: book1.book_id },
    },
    update: {},
    create: { course_id: course1.course_id, book_id: book1.book_id, semester_used: 'HK1' },
  }).catch(() => {});

  await prisma.course_book.create({
    data: { course_id: course2.course_id, book_id: book2.book_id, semester_used: 'HK2' },
  }).catch(() => {});

  await prisma.course_book.create({
    data: { course_id: course3.course_id, book_id: book3.book_id, semester_used: 'HK1' },
  }).catch(() => {});

  await prisma.course_book.create({
    data: { course_id: course4.course_id, book_id: book4.book_id, semester_used: 'HK1' },
  }).catch(() => {});
  console.log('✅ Course-Book linked');

  // 10. Library (students owning some books)
  const students = await prisma.student.findMany({ where: { student_code: { in: ['SV001', 'SV002', 'SV003'] } } });
  for (const s of students) {
    await prisma.library.upsert({
      where: {
        student_id_book_id: { student_id: s.user_id, book_id: book1.book_id },
      },
      update: {},
      create: {
        student_id: s.user_id,
        book_id: book1.book_id,
        reading_progress: s.student_code === 'SV001' ? 45 : 0,
      },
    }).catch(() => {});
  }
  console.log('✅ Library entries created');

  console.log('\n🎉 Seed completed successfully!');
  console.log('\n--- Login credentials (password: password123) ---');
  console.log('Admin:  admin@school.edu.vn  | lecturer_code: ADMIN001');
  console.log('Teacher: gv1@school.edu.vn   | lecturer_code: GV001');
  console.log('Teacher: gv2@school.edu.vn   | lecturer_code: GV002');
  console.log('Teacher: gv3@school.edu.vn   | lecturer_code: GV003');
  console.log('Student: sv001@school.edu.vn | student_code: SV001');
  console.log('Student: sv002@school.edu.vn | student_code: SV002');
  console.log('Student: sv003@school.edu.vn | student_code: SV003');
  console.log('Student: sv004@school.edu.vn | student_code: SV004');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
