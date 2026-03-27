export type ChatMessage = {
  id: string;
  role: 'user' | 'model';
  content: string;
  type: 'text' | 'tool_call' | 'error';
  tool?: string;
  data?: any;
};
