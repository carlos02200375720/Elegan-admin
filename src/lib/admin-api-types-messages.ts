export type MessageItem = {
  id?: string;
  userId?: string;
  user_id?: string;
  userName?: string;
  userEmail?: string;
  sender?: string;
  senderRole?: string;
  fromAdmin?: boolean;
  isAdmin?: boolean;
  text: string;
  mediaUrl?: string;
  mediaType?: string;
  mediaName?: string;
  createdAt?: string;
  timestamp?: string;
  [key: string]: unknown;
};

export type MessageThread = {
  userId: string;
  userName: string;
  userEmail?: string;
  hasResolvedName?: boolean;
  lastText: string;
  lastAt?: string;
  messages: MessageItem[];
};

export type UploadedMedia = {
  url: string;
  objectName?: string;
  contentType?: string;
  size?: number;
};

