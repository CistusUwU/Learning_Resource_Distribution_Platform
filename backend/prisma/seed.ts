import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const PASSWORD_HASH = bcrypt.hashSync('password123', 10);

/** 14 ngành đào tạo — mã ngắn duy nhất (≤20 ký tự) */
const MAJOR_DEFS: { code: string; name: string }[] = [
  { code: 'TLH', name: 'Tâm lý học' },
  { code: 'KTYSC', name: 'Kỹ thuật Y sinh' },
  { code: 'YK', name: 'Y khoa' },
  { code: 'YHDP', name: 'Y học dự phòng' },
  { code: 'YHCT', name: 'Y học cổ truyền' },
  { code: 'DH', name: 'Dược học' },
  { code: 'DD', name: 'Điều dưỡng' },
  { code: 'HS', name: 'Hộ sinh' },
  { code: 'DINHDD', name: 'Dinh dưỡng' },
  { code: 'RHM', name: 'Răng hàm mặt' },
  { code: 'KTXNYH', name: 'Kỹ thuật Xét nghiệm y học' },
  { code: 'KTHAYH', name: 'Kỹ thuật Hình ảnh y học' },
  { code: 'KTPHCN', name: 'Kỹ thuật Phục hồi chức năng' },
  { code: 'YTCC', name: 'Y tế công cộng' },
];

const FACULTY = 'Trường Đại học Y Dược';

async function main() {
  console.log('🌱 Starting seed (Y Dược — không giáo trình)...');

  const majors = await Promise.all(
    MAJOR_DEFS.map((m) =>
      prisma.major.upsert({
        where: { major_code: m.code },
        update: {
          major_name: m.name,
          description: `Ngành ${m.name}`,
          faculty: FACULTY,
          is_active: true,
        },
        create: {
          major_code: m.code,
          major_name: m.name,
          description: `Ngành ${m.name}`,
          faculty: FACULTY,
          is_active: true,
        },
      }),
    ),
  );
  const byCode = (code: string) => {
    const found = majors.find((x) => x.major_code === code);
    if (!found) throw new Error(`Missing major ${code}`);
    return found;
  };

  console.log('✅ Ngành:', majors.length);

  // Admin — Nguyễn Thị Bò, gắn ngành Y khoa
  const majorYK = byCode('YK');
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
    update: {
      is_admin: true,
      full_name: 'Nguyễn Thị Bò',
      major_id: majorYK.major_id,
      title: 'Quản trị viên',
    },
    create: {
      user_id: adminUser.user_id,
      lecturer_code: 'ADMIN001',
      full_name: 'Nguyễn Thị Bò',
      major_id: majorYK.major_id,
      title: 'Quản trị viên',
      is_admin: true,
    },
  });
  console.log('✅ Admin: admin@school.edu.vn | Nguyễn Thị Bò | Y khoa');

  // 3 giảng viên — các ngành khác nhau
  const lecturerSpecs = [
    { code: 'GV001', email: 'gv1@school.edu.vn', name: 'Phạm Văn Dược', major: 'DH', title: 'Giảng viên' },
    { code: 'GV002', email: 'gv2@school.edu.vn', name: 'Hoàng Thị Điều', major: 'DD', title: 'Giảng viên' },
    { code: 'GV003', email: 'gv3@school.edu.vn', name: 'Đỗ Minh Răng', major: 'RHM', title: 'Phó giáo sư' },
  ] as const;

  for (const spec of lecturerSpecs) {
    const u = await prisma.user.upsert({
      where: { email: spec.email },
      update: { password_hash: PASSWORD_HASH },
      create: {
        email: spec.email,
        password_hash: PASSWORD_HASH,
        is_active: true,
      },
    });
    await prisma.lecturer.upsert({
      where: { lecturer_code: spec.code },
      update: {
        full_name: spec.name,
        major_id: byCode(spec.major).major_id,
        title: spec.title,
        is_admin: false,
      },
      create: {
        user_id: u.user_id,
        lecturer_code: spec.code,
        full_name: spec.name,
        major_id: byCode(spec.major).major_id,
        title: spec.title,
        is_admin: false,
      },
    });
  }
  console.log('✅ Giảng viên: GV001 (Dược), GV002 (Điều dưỡng), GV003 (RHM)');

  // 3 sinh viên — các ngành khác nhau
  const studentSpecs = [
    { code: 'SV001', email: 'sv001@school.edu.vn', name: 'Lê Thị Tâm', major: 'TLH', class_name: 'TLH-K24' },
    { code: 'SV002', email: 'sv002@school.edu.vn', name: 'Võ Văn Phòng', major: 'YHDP', class_name: 'YHDP-K24' },
    { code: 'SV003', email: 'sv003@school.edu.vn', name: 'Bùi Thị Sinh', major: 'KTYSC', class_name: 'KTYSC-K24' },
  ] as const;

  for (const spec of studentSpecs) {
    const u = await prisma.user.upsert({
      where: { email: spec.email },
      update: { password_hash: PASSWORD_HASH },
      create: {
        email: spec.email,
        password_hash: PASSWORD_HASH,
        is_active: true,
      },
    });
    await prisma.student.upsert({
      where: { student_code: spec.code },
      update: {
        full_name: spec.name,
        major_id: byCode(spec.major).major_id,
        class_name: spec.class_name,
      },
      create: {
        user_id: u.user_id,
        student_code: spec.code,
        full_name: spec.name,
        major_id: byCode(spec.major).major_id,
        enrollment_year: 2024,
        class_name: spec.class_name,
      },
    });
  }
  console.log('✅ Sinh viên: SV001 (Tâm lý), SV002 (Y học dự phòng), SV003 (KTY sinh)');

  console.log('\n🎉 Seed xong — không tạo sách / khóa học / thư viện.');
  console.log('\n--- Đăng nhập (mật khẩu: password123) ---');
  console.log('Admin:   admin@school.edu.vn  | ADMIN001 | Nguyễn Thị Bò');
  console.log('GV:      gv1@school.edu.vn    | GV001');
  console.log('GV:      gv2@school.edu.vn    | GV002');
  console.log('GV:      gv3@school.edu.vn    | GV003');
  console.log('SV:      sv001@school.edu.vn  | SV001');
  console.log('SV:      sv002@school.edu.vn  | SV002');
  console.log('SV:      sv003@school.edu.vn  | SV003');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
