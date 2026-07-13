#!/usr/bin/env node
/**
 * Personality MCP Server — 多类型人格测试
 * 支持: MBTI (简化+认知), 九型人格 (标准+深度), 大五人格 (标准+简版),
 *       DISC, DogTI狗狗人格, 动物系人格, 猫咪人格, 暗黑三角
 */
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { questionBank } from './questions.js';
import { calculateResult } from './calculator.js';

const server = new Server({ name: 'personality-mcp-server', version: '1.0.0' }, { capabilities: { tools: {} } });

const TEST_TYPES = [
  { value: 'mbti_simplified',  label: 'MBTI简化版',     desc: '28题，基于E/I S/N T/F J/P四维度的快速测试', count: 28 },
  { value: 'mbti_cognitive',   label: 'MBTI认知功能版', desc: '48题，基于Jung 8种认知功能的深度测试', count: 48 },
  { value: 'enneagram',        label: '九型人格',       desc: '36题，9种核心人格类型', count: 36 },
  { value: 'enneagram_advanced', label: '九型人格深度版', desc: '72题，含翼型深度分析', count: 72 },
  { value: 'bigfive',          label: '大五人格',       desc: '50题，OCEAN五维度', count: 50 },
  { value: 'bigfive_short',    label: '大五人格简版',   desc: '25题，快速OCEAN测试', count: 25 },
  { value: 'disc',             label: 'DISC',           desc: '28题，D/I/S/C行为风格', count: 28 },
  { value: 'dogti',            label: 'DogTI狗狗人格',  desc: '24题，8种狗狗人格', count: 24 },
  { value: 'animal',           label: '动物系人格',     desc: '30题，8种动物人格', count: 30 },
  { value: 'cat',              label: '猫咪人格',       desc: '20题，8种猫咪人格', count: 20 },
  { value: 'dark_triad',       label: '暗黑三角',       desc: '27题，自恋/马基雅维利/精神病态', count: 27 },
];

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: 'list_tests',
      description: `列出所有${TEST_TYPES.length}种可用的测试类型`,
      inputSchema: { type: 'object', properties: {}, required: [] },
    },
    {
      name: 'start_test',
      description: `开始人格测试。可选: ${TEST_TYPES.map(t => `${t.value}(${t.label})`).join(', ')}`,
      inputSchema: {
        type: 'object',
        properties: {
          testType: { type: 'string', enum: TEST_TYPES.map(t => t.value), description: '测试类型' },
        },
        required: ['testType'],
      },
    },
    {
      name: 'answer_question',
      description: '提交答案(1-5分)并获取下一题',
      inputSchema: {
        type: 'object',
        properties: {
          session: { type: 'object', description: '测试会话状态', properties: {
            testType: { type: 'string' }, answers: { type: 'array' }, currentQuestionIndex: { type: 'number' },
          }, required: ['testType', 'answers', 'currentQuestionIndex'] },
          score: { type: 'number', description: '1=强烈不同意 ... 5=强烈同意', minimum: 1, maximum: 5 },
        },
        required: ['session', 'score'],
      },
    },
    {
      name: 'get_progress',
      description: '查询当前测试进度',
      inputSchema: {
        type: 'object',
        properties: { session: { type: 'object' } },
        required: ['session'],
      },
    },
    {
      name: 'calculate_result',
      description: '计算最终测试结果',
      inputSchema: {
        type: 'object',
        properties: { session: { type: 'object' } },
        required: ['session'],
      },
    },
  ],
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    if (name === 'list_tests') {
      return { content: [{ type: 'text', text: JSON.stringify({ tests: TEST_TYPES.map(t => ({
        type: t.value, label: t.label, description: t.desc, questionCount: t.count,
      })) }, null, 2) }] };
    }

    if (name === 'start_test') {
      const testType = String(args?.testType ?? '');
      const questions = questionBank[testType];
      if (!questions) return { content: [{ type: 'text', text: JSON.stringify({ error: `未知测试类型: ${testType}` }) }], isError: true };

      const info = TEST_TYPES.find(t => t.value === testType);
      const session = { testType, answers: [] as {questionId:number;score:number}[], currentQuestionIndex: 0 };

      return { content: [{ type: 'text', text: JSON.stringify({
        message: `【${info?.label}】已开始！共${questions.length}题`,
        testType, testLabel: info?.label, testDescription: info?.desc,
        currentQuestion: { index: 1, total: questions.length, question: questions[0] },
        session,
        instruction: '1=强烈不同意, 2=不同意, 3=中立, 4=同意, 5=强烈同意',
      }, null, 2) }] };
    }

    if (name === 'answer_question') {
      const session = (args?.session ?? { testType: '', answers: [], currentQuestionIndex: 0 }) as any;
      const score = Number(args?.score ?? 3);
      const questions = questionBank[session.testType];
      if (!questions) return { content: [{ type: 'text', text: JSON.stringify({ error: '无效的会话状态' }) }], isError: true };

      const currentQ = questions[session.currentQuestionIndex];
      const updatedSession = {
        ...session,
        answers: [...session.answers, { questionId: currentQ.id, score }],
        currentQuestionIndex: session.currentQuestionIndex + 1,
      };

      if (updatedSession.currentQuestionIndex >= questions.length) {
        return { content: [{ type: 'text', text: JSON.stringify({
          message: '所有问题已回答完毕！',
          completed: true,
          progress: { answered: updatedSession.answers.length, total: questions.length },
          session: updatedSession,
          nextStep: '请使用 calculate_result 工具计算你的人格类型',
        }, null, 2) }] };
      }

      const nextQ = questions[updatedSession.currentQuestionIndex];
      return { content: [{ type: 'text', text: JSON.stringify({
        message: '答案已记录',
        progress: { answered: updatedSession.answers.length, total: questions.length, percentage: Math.round(updatedSession.answers.length / questions.length * 100) },
        nextQuestion: { index: updatedSession.currentQuestionIndex + 1, total: questions.length, question: nextQ },
        session: updatedSession,
      }, null, 2) }] };
    }

    if (name === 'get_progress') {
      const session = (args?.session ?? {}) as any;
      const questions = questionBank[session.testType];
      if (!questions) return { content: [{ type: 'text', text: JSON.stringify({ error: '无效的会话状态' }) }], isError: true };
      return { content: [{ type: 'text', text: JSON.stringify({
        testType: session.testType,
        progress: { answered: session.answers?.length ?? 0, total: questions.length, percentage: Math.round(((session.answers?.length ?? 0) / questions.length) * 100) },
        completed: (session.answers?.length ?? 0) >= questions.length,
      }, null, 2) }] };
    }

    if (name === 'calculate_result') {
      const session = (args?.session ?? {}) as any;
      const questions = questionBank[session.testType];
      if (!questions) return { content: [{ type: 'text', text: JSON.stringify({ error: '无效的会话状态' }) }], isError: true };

      if (!session.answers || session.answers.length < questions.length) {
        return { content: [{ type: 'text', text: JSON.stringify({
          error: '测试尚未完成', progress: { answered: session.answers?.length ?? 0, total: questions.length },
        }, null, 2) }] };
      }

      const result = calculateResult(session.answers, session.testType);
      return { content: [{ type: 'text', text: JSON.stringify({ message: '测试完成！', ...result }, null, 2) }] };
    }

    return { content: [{ type: 'text', text: JSON.stringify({ error: '未知工具' }) }], isError: true };
  } catch (error) {
    return { content: [{ type: 'text', text: JSON.stringify({ error: error instanceof Error ? error.message : '未知错误' }) }], isError: true };
  }
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('Personality MCP Server running on stdio');
}
main().catch((error) => { console.error('Server error:', error); process.exit(1); });
