export interface SignUpDto {
  email: string;
  password: string;
}

export interface SignInDto {
  email: string;
  password: string;
}

export interface ChangeEmailDto {
  userId: string;
  newEmail: string;
  password: string;
}

export interface ChangePasswordDto {
  userId: string;
  currentPassword: string;
  newPassword: string;
}

export interface AuthResponseDto {
  user: {
    id: string;
    email: string;
    display_name?: string | null;
    avatar_url?: string | null;
    favorite_team?: string | null;
  };
  token: string;
}
