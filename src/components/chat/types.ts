export type ChatMessage = {
  id: string;
  role: 'user' | 'model';
  content: string;
  type: 'text' | 'tool_call' | 'error' | 'cost_confirm' | 'news';
  tool?: string;
  data?: any;
  newsData?: {
    articles: Array<{
      id: string;
      title: string;
      summary: string;
      imageUrl?: string;
      url: string;
      source: string;
      publishedAt: string;
    }>;
    total: number;
  };
  pendingConfirmationId?: string;
  costs?: { chat: number; tool: number; total: number; balance?: number };
  buyPctPath?: string;
  createdAt?: string;
};

export type ChatSession = {
  session_id: string;
  title: string;
  pinned: boolean;
  message_count: number;
  preview?: string;
  updated_at: string;
  created_at: string;
};
