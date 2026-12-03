export interface Profile {
  userId: string;
  displayName: string;
  birthDate: string;
  bio: string | null;
  gender: string;
  interestedIn: string;
  photoUrl?: string | null;
  createdAt: string;
  updatedAt: string;
}
