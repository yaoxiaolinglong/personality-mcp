// 通用问题结构
export interface Question {
  id: number;
  text: string;
  dimension?: string;       // 维度标签（按测试类型变化）
  cognitiveFunction?: string;
  trait?: string;           // 大五/DISC/九型等
  reverse?: boolean;        // 反向计分
  group?: string;           // 暗黑三角等分组标签
}

export interface Answer {
  questionId: number;
  score: number; // 1-5
}

export interface TestSession {
  testType: string;
  answers: Answer[];
  currentQuestionIndex: number;
}

export interface TestResult {
  type: string;              // 最终类型代码
  typeName?: string;         // 类型名称
  category?: string;         // 所属大类
  scores: Record<string, number>; // 各维度得分
  extra?: Record<string, any>;    // 额外信息（翼型、副型、副属等）
  description: string;
}

// 题库索引
export type QuestionBank = Record<string, Question[]>;

