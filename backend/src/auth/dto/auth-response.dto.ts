export class AuthResponseDto {
  access_token: string;
  user: {
    id: number;
    university_id: string;
    full_name: string;
    email: string;
    role: string;
  };
}
