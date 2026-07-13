import { Answer, TestResult } from './types.js';
import { questionBank } from './questions.js';

/** 根据测试类型和答案计算结果 */
export function calculateResult(answers: Answer[], testType: string): TestResult {
  switch (testType) {
    case 'mbti_simplified': return calcMBTISimplified(answers);
    case 'mbti_cognitive':  return calcMBTICognitive(answers);
    case 'enneagram': case 'enneagram_advanced': return calcEnneagram(answers, testType);
    case 'bigfive': case 'bigfive_short': return calcBigFive(answers, testType);
    case 'disc': return calcDISC(answers);
    case 'dogti': return calcDogTI(answers);
    case 'animal': return calcAnimal(answers);
    case 'cat': return calcCat(answers);
    case 'dark_triad': return calcDarkTriad(answers);
    default: return { type: 'unknown', scores: {}, description: '未知测试类型' };
  }
}

/* ==================== MBTI 简化版 ==================== */
function calcMBTISimplified(answers: Answer[]): TestResult {
  const dims = ['E','I','S','N','T','F','J','P'];
  const scores: Record<string,number> = Object.fromEntries(dims.map(d => [d, 0]));
  const opposite: Record<string,string> = {E:'I',I:'E',S:'N',N:'S',T:'F',F:'T',J:'P',P:'J'};

  for (const a of answers) {
    const q = questionBank['mbti_simplified'].find(q => q.id === a.questionId);
    if (!q?.dimension) continue;
    const selfScore = a.score - 1;
    const oppScore = 4 - selfScore;
    scores[q.dimension] += selfScore;
    scores[opposite[q.dimension]] += oppScore;
  }

  const type = (scores.E >= scores.I ? 'E' : 'I') + (scores.S >= scores.N ? 'S' : 'N')
    + (scores.T >= scores.F ? 'T' : 'F') + (scores.J >= scores.P ? 'J' : 'P');

  return { type, scores, description: mbtiDescriptions[type] || '' };
}

const mbtiDescriptions: Record<string,string> = {
  'INTJ':'建筑师 — 富有想象力的战略思想家，一切皆在计划之中',
  'INTP':'逻辑学家 — 创造性的发明家，对知识有无止境的渴望',
  'ENTJ':'指挥官 — 大胆、富有想象力且意志强大的领导者',
  'ENTP':'辩论家 — 聪明好奇的思想者，无法抗拒智力挑战',
  'INFJ':'提倡者 — 安静神秘但鼓舞人心的理想主义者',
  'INFP':'调停者 — 诗意善良的利他主义者',
  'ENFJ':'主人公 — 魅力十足能鼓舞人心的领袖',
  'ENFP':'竞选者 — 热情有创造力的自由精神',
  'ISTJ':'物流师 — 实际且注重事实，可靠性不容置疑',
  'ISFJ':'守卫者 — 专注而温暖的守护者',
  'ESTJ':'总经理 — 出色的管理者，无与伦比的组织能力',
  'ESFJ':'执政官 — 富有同情心且受人欢迎的合作者',
  'ISTP':'鉴赏家 — 大胆且实际的实验者',
  'ISFP':'探险家 — 灵活有魅力的艺术家',
  'ESTP':'企业家 — 聪明、精力充沛且敏锐',
  'ESFP':'表演者 — 自发、热情、充满活力的表演者',
};

/* ==================== MBTI 认知功能版 ==================== */

const functionStacks: Record<string,string[]> = {
  'INTJ':['Ni','Te','Fi','Se'],'INTP':['Ti','Ne','Si','Fe'],'ENTJ':['Te','Ni','Se','Fi'],'ENTP':['Ne','Ti','Fe','Si'],
  'INFJ':['Ni','Fe','Ti','Se'],'INFP':['Fi','Ne','Si','Te'],'ENFJ':['Fe','Ni','Se','Ti'],'ENFP':['Ne','Fi','Te','Si'],
  'ISTJ':['Si','Te','Fi','Ne'],'ISFJ':['Si','Fe','Ti','Ne'],'ESTJ':['Te','Si','Ne','Fi'],'ESFJ':['Fe','Si','Ne','Ti'],
  'ISTP':['Ti','Se','Ni','Fe'],'ISFP':['Fi','Se','Ni','Te'],'ESTP':['Se','Ti','Fe','Ni'],'ESFP':['Se','Fi','Te','Ni'],
};

function calcMBTICognitive(answers: Answer[]): TestResult {
  const funcs = ['Ne','Ni','Se','Si','Te','Ti','Fe','Fi'];
  const scores: Record<string,number> = Object.fromEntries(funcs.map(f => [f, 0]));

  for (const a of answers) {
    const q = questionBank['mbti_cognitive'].find(q => q.id === a.questionId);
    if (!q?.cognitiveFunction) continue;
    scores[q.cognitiveFunction] += a.score;
  }

  const sorted = Object.entries(scores).sort((a,b) => b[1] - a[1]);
  const [dom, aux] = sorted.slice(0, 2).map(s => s[0]);

  let type = 'XXXX';
  for (const [t, stack] of Object.entries(functionStacks)) {
    if (stack[0] === dom && stack[1] === aux) { type = t; break; }
  }
  if (type === 'XXXX') {
    const domMap: Record<string,string[]> = {Ni:['INTJ','INFJ'],Ne:['ENTP','ENFP'],Si:['ISTJ','ISFJ'],Se:['ESTP','ESFP'],Ti:['INTP','ISTP'],Te:['ENTJ','ESTJ'],Fi:['INFP','ISFP'],Fe:['ENFJ','ESFJ']};
    for (const ct of domMap[dom] || []) { if (functionStacks[ct][1] === aux) { type = ct; break; } }
    if (type === 'XXXX') type = domMap[dom]?.[0] || 'INTP';
  }

  return { type, typeName: mbtiDescriptions[type], scores, extra: { functionStack: functionStacks[type], dominant: dom, auxiliary: aux }, description: mbtiDescriptions[type] || '' };
}

/* ==================== 九型人格 ==================== */

const enneagramTypes: Record<string,{name:string,category:string,desc:string,wing:string}> = {
  '1': {name:'完美主义者',category:'理性组',desc:'讲究原则、追求完美的改革者，拥有强烈的对错观念',wing:'1w9 或 1w2'},
  '2': {name:'助人者',category:'感性组',desc:'慷慨、体贴、善于表达爱的给予者',wing:'2w1 或 2w3'},
  '3': {name:'成就者',category:'感性组',desc:'自信、追求成功的实干家，注重形象',wing:'3w2 或 3w4'},
  '4': {name:'艺术家',category:'感性组',desc:'敏感、富有创造力、追求独特表达的个体主义者',wing:'4w3 或 4w5'},
  '5': {name:'观察者',category:'理性组',desc:'求知欲强、善于分析、追求独立的思考者',wing:'5w4 或 5w6'},
  '6': {name:'忠诚者',category:'理性组',desc:'负责任、忠诚、善于团队合作的安全寻求者',wing:'6w5 或 6w7'},
  '7': {name:'享乐者',category:'感性组',desc:'热爱冒险、乐观、精力充沛的多面手',wing:'7w6 或 7w8'},
  '8': {name:'挑战者',category:'理性组',desc:'强势自信、勇于面对挑战的保护者',wing:'8w7 或 8w9'},
  '9': {name:'和平者',category:'理性组',desc:'温和友善、善于调解冲突的和谐寻求者',wing:'9w8 或 9w1'},
};

function calcEnneagram(answers: Answer[], testType: string): TestResult {
  const groups = ['1','2','3','4','5','6','7','8','9'];
  const scores: Record<string,number> = Object.fromEntries(groups.map(g => [g, 0]));
  const bankKey = testType === 'enneagram_advanced' ? 'enneagram_advanced' : 'enneagram';
  const questions = questionBank[bankKey];

  for (const a of answers) {
    const q = questions.find(q => q.id === a.questionId);
    if (!q?.trait && !q?.group) continue;
    const key = (q.trait || q.group)!;
    if (scores[key] !== undefined) scores[key] += a.score;
  }

  const sorted = Object.entries(scores).sort((a,b) => b[1] - a[1]);
  const primary = sorted[0][0];
  const info = enneagramTypes[primary];

  return {
    type: `Type ${primary}`,
    typeName: info.name,
    category: info.category,
    scores,
    extra: {
      wing: info.wing,
      primaryType: primary,
      scoresBreakdown: sorted.map(([k,v]) => ({type: `Type ${k}`, name: enneagramTypes[k].name, score: v})),
    },
    description: info.desc,
  };
}

/* ==================== 大五 / OCEAN ==================== */

const bigFiveDimensions: Record<string,string> = { O: '开放性', C: '尽责性', E: '外向性', A: '宜人性', N: '神经质' };
const bigFiveDescs: Record<string,{high:string,low:string}> = {
  O: {high:'高开放性 — 富有想象力、好奇心强、喜欢尝试新事物', low:'低开放性 — 务实、传统、偏好熟悉的事物'},
  C: {high:'高尽责性 — 自律、有条理、目标导向', low:'低尽责性 — 灵活、随性、顺其自然'},
  E: {high:'高外向性 — 健谈、精力充沛、喜欢社交', low:'低外向性（内向）— 安静、独处充电、深度思考'},
  A: {high:'高宜人性 — 信任他人、有同情心、合作性强', low:'低宜人性 — 竞争性强、质疑权威、独立思考'},
  N: {high:'高神经质 — 情绪敏感、容易焦虑和压力', low:'低神经质（情绪稳定）— 冷静、抗压力强、情绪平稳'},
};

function calcBigFive(answers: Answer[], testType: string): TestResult {
  const dims = ['O','C','E','A','N'];
  const scores: Record<string,number> = Object.fromEntries(dims.map(d => [d, 0]));
  const counts: Record<string,number> = Object.fromEntries(dims.map(d => [d, 0]));
  const bankKey = testType === 'bigfive_short' ? 'bigfive_short' : 'bigfive';
  const questions = questionBank[bankKey];

  for (const a of answers) {
    const q = questions.find(q => q.id === a.questionId);
    if (!q?.trait) continue;
    let score = a.score;
    if (q.reverse) score = 6 - score;
    scores[q.trait] += score;
    counts[q.trait] += 1;
  }

  // 百分比化
  const maxPerQ = 5;
  const pct: Record<string,number> = {};
  for (const d of dims) {
    pct[d] = counts[d] > 0 ? Math.round(scores[d] / (counts[d] * maxPerQ) * 100) : 50;
  }

  const summary = dims.map((d: string) => {
    const level = pct[d] >= 70 ? bigFiveDescs[d].high : pct[d] <= 30 ? bigFiveDescs[d].low : `${bigFiveDimensions[d]} — 中等`;
    return { dimension: d, label: bigFiveDimensions[d], score: Math.round(scores[d]*10)/10, max: counts[d]*maxPerQ, percentage: pct[d], level };
  });

  return { type: 'bigfive', typeName: '大五人格 (OCEAN)', scores: pct, extra: { detail: summary }, description: summary.map((s: any) => `${s.label}: ${s.level}`).join('\n') };
}

/* ==================== DISC ==================== */

const discTypes: Record<string,{name:string,desc:string,emoji:string}> = {
  D: {name:'支配型 (Dominance)', desc:'直接、果断、以结果为导向。喜欢挑战和掌控局面。',emoji:'🦅'},
  I: {name:'影响型 (Influence)', desc:'热情、社交、乐观。善于说服和激励他人。',emoji:'🦜'},
  S: {name:'稳健型 (Steadiness)', desc:'耐心、谦逊、善于倾听。重视稳定和合作。',emoji:'🕊️'},
  C: {name:'谨慎型 (Conscientiousness)', desc:'精确、分析、注重细节。追求质量和准确性。',emoji:'🦉'},
};

function calcDISC(answers: Answer[]): TestResult {
  const dims = ['D','I','S','C'];
  const scores: Record<string,number> = Object.fromEntries(dims.map(d => [d, 0]));
  const questions = questionBank['disc'];

  for (const a of answers) {
    const q = questions.find(q => q.id === a.questionId);
    if (!q?.trait) continue;
    scores[q.trait] += a.score;
  }

  const sorted = Object.entries(scores).sort((a,b) => b[1] - a[1]);
  const primary = sorted[0][0];
  const secondary = sorted[1][0];
  const info = discTypes[primary];
  return {
    type: primary, typeName: info.name, scores,
    extra: { primary, secondary, combination: `${primary}${secondary}`, allScores: sorted.map(([k,v]) => ({type:k, name:discTypes[k].name, score:v})) },
    description: `${info.emoji} ${info.name}\n${info.desc}\n\n组合型: ${primary}${secondary}`,
  };
}

/* ==================== DogTI 狗狗人格 ==================== */

const dogTypes: Record<string,{name:string,desc:string,emoji:string}> = {
  'golden': {name:'金毛寻回犬', desc:'你热情友善、对谁都友好，像金毛一样温暖可靠。忠诚且乐于付出，是最佳伙伴。',emoji:'🦮'},
  'husky':  {name:'哈士奇', desc:'你精力旺盛、爱闹爱玩，像二哈一样活泼搞笑。自由奔放，总是带来欢乐和意外。',emoji:'🐺'},
  'corgi':  {name:'柯基', desc:'你可爱迷人、人缘极好，像柯基一样走到哪里都是焦点。性格开朗、喜欢社交。',emoji:'🐕'},
  'shiba':  {name:'柴犬', desc:'你独立倔强、有自己的坚持，像柴犬一样高冷又可爱。对熟人亲热，对陌生人保持距离。',emoji:'🐶'},
  'border': {name:'边牧', desc:'你聪明绝顶、学习能力超强，像边牧一样多才多艺。精力充沛，喜欢挑战新事物。',emoji:'🐑'},
  'poodle': {name:'贵宾犬', desc:'你优雅精致、注重形象，像贵宾犬一样时尚迷人。聪明且善于表达。',emoji:'🐩'},
  'bulldog':{name:'斗牛犬', desc:'你外表严肃内心温柔，像斗牛犬一样稳重可靠。一旦认定就不会轻易改变。',emoji:'🐗'},
  'chihuahua':{name:'吉娃娃', desc:'你小小身体大大能量，像吉娃娃一样勇敢无畏。精力充沛，对主人极度忠诚。',emoji:'🐾'},
};

function calcDogTI(answers: Answer[]): TestResult {
  const types = Object.keys(dogTypes);
  const scores: Record<string,number> = Object.fromEntries(types.map(t => [t, 0]));
  const questions = questionBank['dogti'];

  for (const a of answers) {
    const q = questions.find(q => q.id === a.questionId);
    if (!q?.trait) continue;
    scores[q.trait] += a.score;
  }

  const sorted = Object.entries(scores).sort((a,b) => b[1] - a[1]);
  const primary = sorted[0][0];
  const info = dogTypes[primary];
  return {
    type: primary, typeName: info.name, scores,
    extra: { allScores: sorted.map(([k,v]) => ({type:k, name:dogTypes[k].name, score:v})) },
    description: `${info.emoji} ${info.name}\n${info.desc}`,
  };
}

/* ==================== 动物系人格 ==================== */

const animalTypes: Record<string,{name:string,desc:string,emoji:string}> = {
  'lion': {name:'狮子', desc:'你有天生的领导气场，像狮子一样威严而可靠。勇敢果断，是团队的天然核心。',emoji:'🦁'},
  'dolphin': {name:'海豚', desc:'你聪明灵活、善于沟通，像海豚一样合群又机灵。总能在团队中起到润滑作用。',emoji:'🐬'},
  'eagle': {name:'老鹰', desc:'你目光长远、目标明确，像老鹰一样俯瞰全局。独立且高效，不达目的不罢休。',emoji:'🦅'},
  'wolf': {name:'狼', desc:'你忠诚团结、有团队精神，像狼一样重视伙伴。敏锐且善于谋划。',emoji:'🐺'},
  'cat_animal': {name:'猫', desc:'你独立优雅、随性从容，像猫一样自由自在。有自己独特的节奏和品味。',emoji:'🐱'},
  'rabbit': {name:'兔子', desc:'你温和细腻、善良体贴，像兔子一样让人感到安心。感知力强，注重和谐。',emoji:'🐰'},
  'fox': {name:'狐狸', desc:'你机智灵活、思维敏捷，像狐狸一样善于应变。有敏锐的洞察力和出色的适应力。',emoji:'🦊'},
  'bear': {name:'熊', desc:'你沉稳厚重、给人安全感，像熊一样可靠而温和。外表也许慢悠悠，内心却很有力量。',emoji:'🐻'},
};

function calcAnimal(answers: Answer[]): TestResult {
  const types = Object.keys(animalTypes);
  const scores: Record<string,number> = Object.fromEntries(types.map(t => [t, 0]));
  const questions = questionBank['animal'];

  for (const a of answers) {
    const q = questions.find(q => q.id === a.questionId);
    if (!q?.trait) continue;
    scores[q.trait] += a.score;
  }

  const sorted = Object.entries(scores).sort((a,b) => b[1] - a[1]);
  const primary = sorted[0][0];
  const info = animalTypes[primary];
  return {
    type: primary, typeName: info.name, scores,
    extra: { allScores: sorted.map(([k,v]) => ({type:k, name:animalTypes[k].name, score:v})) },
    description: `${info.emoji} ${info.name}\n${info.desc}`,
  };
}

/* ==================== 猫咪人格 ==================== */

const catTypes: Record<string,{name:string,desc:string,emoji:string}> = {
  'persian': {name:'波斯猫', desc:'你优雅高贵，像波斯猫一样有着贵族气质。喜欢安逸舒适的生活，享受被宠爱。',emoji:'😺'},
  'siamese': {name:'暹罗猫', desc:'你聪明话多、善于表达，像暹罗猫一样有说不完的话。好奇心旺盛，喜欢与人互动。',emoji:'😸'},
  'british': {name:'英短', desc:'你温顺稳重、不张扬，像英短一样圆润可爱。内心柔软，喜欢安静地陪伴。',emoji:'😼'},
  'bengal': {name:'豹猫', desc:'你活力满满、爱冒险，像豹猫一样充满野性美。精力充沛，喜欢探索未知。',emoji:'🐆'},
  'ragdoll': {name:'布偶猫', desc:'你温柔体贴、待人亲切，像布偶猫一样随和亲人。是朋友眼中的治愈系小天使。',emoji:'😻'},
  'sphynx': {name:'无毛猫', desc:'你独特有个性、不在乎他人眼光，像无毛猫一样另类而迷人。勇敢做自己，独树一帜。',emoji:'🙀'},
  'orange': {name:'橘猫', desc:'你憨厚可爱、胃口好、性格好，像橘猫一样讨人喜欢。是公认的最佳室友和伙伴。',emoji:'🐱'},
  'tuxedo': {name:'奶牛猫', desc:'你活泼搞怪、精力过剩，像奶牛猫一样永远在制造惊喜。有你在的地方永远不会无聊。',emoji:'🐄'},
};

function calcCat(answers: Answer[]): TestResult {
  const types = Object.keys(catTypes);
  const scores: Record<string,number> = Object.fromEntries(types.map(t => [t, 0]));
  const questions = questionBank['cat'];

  for (const a of answers) {
    const q = questions.find(q => q.id === a.questionId);
    if (!q?.trait) continue;
    scores[q.trait] += a.score;
  }

  const sorted = Object.entries(scores).sort((a,b) => b[1] - a[1]);
  const primary = sorted[0][0];
  const info = catTypes[primary];
  return {
    type: primary, typeName: info.name, scores,
    extra: { allScores: sorted.map(([k,v]) => ({type:k, name:catTypes[k].name, score:v})) },
    description: `${info.emoji} ${info.name}\n${info.desc}`,
  };
}

/* ==================== 暗黑三角 ==================== */

const darkTriadTraits: Record<string,{name:string; highDesc:string; lowDesc:string}> = {
  'narcissism': {name:'自恋', highDesc:'高自恋 — 渴望赞美、重视外表地位、自我中心', lowDesc:'低自恋 — 谦逊、关注他人、不追求外在光环'},
  'machiavellian': {name:'马基雅维利主义', highDesc:'高马基雅维利 — 策略性、善于操控、功利主义', lowDesc:'低马基雅维利 — 真诚待人、不屑权术、坦率'},
  'psychopathy': {name:'精神病态', highDesc:'高精神病态 — 冲动、冷酷、缺乏共情', lowDesc:'低精神病态 — 温和、有同理心、冷静'},
};

function calcDarkTriad(answers: Answer[]): TestResult {
  const traits = ['narcissism','machiavellian','psychopathy'];
  const scores: Record<string,number> = Object.fromEntries(traits.map(t => [t, 0]));
  const counts: Record<string,number> = Object.fromEntries(traits.map(t => [t, 0]));
  const questions = questionBank['dark_triad'];

  for (const a of answers) {
    const q = questions.find(q => q.id === a.questionId);
    if (!q?.trait) continue;
    scores[q.trait] += a.score;
    counts[q.trait] += 1;
  }

  const maxPerQ = 5;
  const pct: Record<string,number> = {};
  for (const t of traits) {
    pct[t] = counts[t] > 0 ? Math.round(scores[t] / (counts[t] * maxPerQ) * 100) : 50;
  }

  const summary = traits.map(t => {
    const level = pct[t] >= 70 ? darkTriadTraits[t].highDesc : pct[t] <= 30 ? darkTriadTraits[t].lowDesc : `${darkTriadTraits[t].name} — 中等`;
    return { trait: t, label: darkTriadTraits[t].name, score: Math.round(scores[t]*10)/10, percentage: pct[t], level };
  });

  const overall = Object.values(pct).reduce((a,b) => a+b, 0) / traits.length;
  return {
    type: 'dark_triad', typeName: '暗黑三角人格', scores: pct,
    extra: { detail: summary, overallDarkScore: Math.round(overall) },
    description: summary.map((s: any) => `${s.label}: ${s.level}`).join('\n'),
  };
}
