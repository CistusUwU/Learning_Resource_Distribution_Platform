import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private prisma: PrismaService) {}

  async getStats(userId: number) {
    // Đếm số lượng sách trong thư viện của user
    const totalBooks = await this.prisma.library.count({
      where: { student_id: userId },
    });

    // Đếm số lượng flashcards
    const totalFlashcards = await this.prisma.flashcard.count({
      where: { student_id: userId },
    });

    // Đếm số lượng chat sessions
    const totalChatSessions = await this.prisma.chat_session.count({
      where: { student_id: userId },
    });

    // Tính tổng số tin nhắn AI (để làm "Ghi chú AI")
    const totalAiMessages = await this.prisma.chat_message.count({
      where: {
        chat_session: {
          student_id: userId,
        },
        sender_type: 'AI',
      },
    });

    // Mock data cho thời gian học (có thể tính từ library sau)
    const studyHours = 120; // Tạm thời hardcode

    return {
      total_books: totalBooks,
      study_hours: studyHours,
      achievements: 42, // Tạm thời hardcode
      ai_notes: totalAiMessages,
    };
  }

  async getStudyProgress(userId: number) {
    // Mock data cho chart (có thể tính từ user_library.last_read_page sau)
    return {
      labels: ['T1', 'T2', 'T3', 'T4', 'T5', 'T6'],
      data: [450, 520, 300, 700, 650, 900],
    };
  }

  async getTodaySchedule(userId: number) {
    // Mock data cho lịch (có thể tích hợp với calendar sau)
    return [
      {
        time: '08:00',
        title: 'Giải phẫu: Hệ cơ',
        type: 'class',
      },
      {
        time: '14:30',
        title: 'Làm Quiz Dược lý',
        type: 'quiz',
      },
    ];
  }

  async getAchievements(userId: number) {
    // Mock data cho thành tích
    return [
      { id: 1, icon: 'award', color: 'blue' },
      { id: 2, icon: 'award', color: 'emerald' },
      { id: 3, icon: 'award', color: 'amber' },
    ];
  }
}
