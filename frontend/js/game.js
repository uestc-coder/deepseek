/**
 * 心动小屋(哄女友小游戏)逻辑
 *
 * 方案:后端只负责调AI,把AI返回的原始字符串扔回来,
 *      好感值的计算、存储、状态判断全部由前端自己干。
 *
 * 后端返回的字符串内容(AI按system prompt生成):
 *   {"reply":"……算你有点良心","delta":20}
 * 前端收到后自己 JSON.parse,然后:
 *   ① reply → 渲染女朋友气泡
 *   ② delta → 飘字动画 + 算新好感值
 *   ③ newAffection = 当前 + delta,截断到 0~100
 *   ④ newAffection 存 localStorage(刷新不丢)
 *   ⑤ 按 newAffection 判断 ongoing / success / fail
 */

// ===================== DOM 元素 =====================
const enterGameBtn = document.getElementById('enterGameBtn');
const gameAppEl = document.getElementById('gameApp');
const gameBackBtn = document.getElementById('gameBackBtn');
const gameMessagesEl = document.getElementById('gameMessages');
const gameInputEl = document.getElementById('gameInput');
const gameSendBtn = document.getElementById('gameSend');
const favorFillEl = document.getElementById('favorFill');
const favorTextEl = document.getElementById('favorText');
const deltaFloatEl = document.getElementById('deltaFloat');
const successTipEl = document.getElementById('successTip');
const closeSuccessTipBtn = document.getElementById('closeSuccessTip');
const gameFailMaskEl = document.getElementById('gameFailMask');
const gameRestartBtn = document.getElementById('gameRestartBtn');

// ===================== 游戏状态 =====================
// 游戏会话ID:每个浏览器单独生成一个,避免所有人共用后端同一段 ChatMemory;
// "重新开始"时会换一个新ID,相当于让后端从空记忆重新开始
let gameConversationId = 'game-' + genId();
const GAME_START_FAVOR = 20;
const FAVOR_KEY = 'deepseek_game_favor';  // 好感值存这里

let gameEntered = false;
let sending = false;

let favor = GAME_START_FAVOR; // 纯内存,刷新浏览器就重置回20

/** 读当前好感值(纯内存,刷新就没了) */
function loadFavor() {
  return favor;
}

/** 把好感值存进内存(刷新浏览器就清掉,重新开始) */
function saveFavor(v) {
  favor = Math.max(0, Math.min(100, v));
}

// ===================== 进入 / 返回 =====================
function enterGame() {
  welcomeEl.hidden = true;
  gameAppEl.hidden = false;

  // 把当前 conversationId 切到游戏专用的
  currentConversationId = gameConversationId;

  if (gameEntered) return;
  gameEntered = true;

  // 恢复上次的好感值(刷新不丢)
  const favor = loadFavor();
  updateFavorBar(favor, 0);

  // 开场白:根据好感值说不同的话
  if (favor >= 100) {
    renderGameMessage('ai', '(她已经消气了,正黏着你呢~)');
  } else if (favor <= 0) {
    renderGameMessage('ai', '(她还在生闷气,等着你哄...)');
  } else {
    renderGameMessage('ai', '(她正在气头上,等着你哄...)');
  }
}

function backToWelcome() {
  gameAppEl.hidden = true;
  welcomeEl.hidden = false;
}

// ===================== 好感值进度条 =====================
/**
 * 更新进度条 + delta飘字
 * @param {number} affection 最新好感值(0~100)
 * @param {number} delta    这次变化量(0表示不飘字,比如刚进游戏)
 */
function updateFavorBar(affection, delta) {
  const clamped = Math.max(0, Math.min(100, affection));
  favorFillEl.style.width = clamped + '%';
  favorTextEl.textContent = clamped + ' / 100';

  if (delta !== 0) {
    deltaFloatEl.hidden = true;
    deltaFloatEl.className = 'delta-float ' + (delta > 0 ? 'up' : 'down');
    deltaFloatEl.textContent = (delta > 0 ? '+' : '') + delta;
    void deltaFloatEl.offsetWidth;  // 强制回流,让动画重新跑
    deltaFloatEl.hidden = false;
  }
}

// ===================== 消息渲染 =====================
function renderGameMessage(role, text, time) {
  const div = document.createElement('div');
  div.className = `msg ${role}`;

  // 女朋友气泡左边加 💗 头像
  if (role === 'ai') {
    const avatar = document.createElement('div');
    avatar.className = 'avatar avatar-game';
    avatar.textContent = '💗';
    div.appendChild(avatar);
  }

  const bubble = document.createElement('div');
  bubble.className = 'bubble';
  bubble.textContent = text;
  div.appendChild(bubble);

  // 如果有时间,在气泡下面加一行小字(formatTime 是 main.js 里的全局函数)
  if (time && typeof formatTime === 'function') {
    const timeEl = document.createElement('div');
    timeEl.className = 'msg-time';
    timeEl.textContent = formatTime(time);
    div.appendChild(timeEl);
  }

  gameMessagesEl.appendChild(div);
  scrollGameBottom();
  return bubble;
}

function scrollGameBottom() {
  gameMessagesEl.scrollTop = gameMessagesEl.scrollHeight;
}

function autoResizeGame() {
  gameInputEl.style.height = 'auto';
  gameInputEl.style.height = Math.min(gameInputEl.scrollHeight, 150) + 'px';
}

// ===================== 解析AI返回的字符串 =====================
/**
 * AI返回的原始字符串,可能带markdown包裹,也可能有前后废话。
 * 做兜底:去markdown、正则抠出 {...}、try-catch解析。
 * 解析失败就返回默认值,不让游戏崩。
 */
function parseAiReply(rawText) {
  try {
    // 去掉 ```json 和 ``` 包裹
    let cleaned = rawText.replace(/```json/gi, '').replace(/```/g, '').trim();
    // 正则抠出第一个 {...}
    const m = cleaned.match(/\{[\s\S]*\}/);
    if (m) {
      const obj = JSON.parse(m[0]);
      return {
        reply: obj.reply || '(她不想说话...)',
        delta: typeof obj.delta === 'number' ? obj.delta : 0
      };
    }
  } catch (e) { /* 解析失败走兜底 */ }
  // 兜底:把原始文本当reply,delta给0
  return { reply: rawText || '(系统没听清,你再说一遍)', delta: 0 };
}

// ===================== 发送消息 =====================
async function sendGame() {
  const prompt = gameInputEl.value.trim();
  if (!prompt || sending) return;

  sending = true;
  gameSendBtn.disabled = true;

  // 先把用户的话渲染出来
  renderGameMessage('user', prompt, Date.now());
  gameInputEl.value = '';
  autoResizeGame();

  // 女朋友"思考中..."气泡
  const thinkingBubble = renderGameMessage('ai', '...');

  try {
    // 后端 GAME_PROMPT 要求从「【系统】当前好感值：XX」读取当前好感,
    // 但后端接口没有单独的字段,所以前端把当前好感拼在 prompt 里一起发过去
    const promptForAi = `【系统】当前好感值：${loadFavor()}\n玩家说：${prompt}`;
    // 调后端:GET /ai/game/chat,后端返回AI的原始字符串
    const rawText = await API.gameChat(promptForAi);

    // 解析成 { reply, delta }
    const { reply, delta } = parseAiReply(rawText);

    // 1. 显示女朋友的回复
    thinkingBubble.textContent = reply;
    // 给AI消息补一个时间小字(插到父级.msg下面,和气泡同级)
    const aiMsgEl = thinkingBubble.parentElement;
    if (aiMsgEl && !aiMsgEl.querySelector('.msg-time') && typeof formatTime === 'function') {
      const timeEl = document.createElement('div');
      timeEl.className = 'msg-time';
      timeEl.textContent = formatTime(Date.now());
      aiMsgEl.appendChild(timeEl);
    }
    scrollGameBottom();

    // 2. 前端自己算新好感值(不信AI的,自己截断边界)
    const oldFavor = loadFavor();
    const newFavor = Math.max(0, Math.min(100, oldFavor + delta));
    saveFavor(newFavor);

    // 3. 更新进度条 + 飘字
    updateFavorBar(newFavor, delta);

    // 4. 前端自己判断状态
    if (newFavor >= 100) {
      // 通关:弹提示条,不挡聊天,继续聊
      successTipEl.hidden = false;
    } else if (newFavor <= 0) {
      // 失败:弹遮罩
      gameFailMaskEl.hidden = false;
    }
  } catch (err) {
    thinkingBubble.textContent = `出错了:${err.message}\n请确认后端服务(8080端口)已启动`;
  } finally {
    sending = false;
    gameSendBtn.disabled = false;
  }
}

// ===================== 重新开始 =====================
/**
 * 前端自己重置好感值回20(后端没restart接口,纯前端操作)
 * 注意:后端ChatMemory里的对话历史没清,AI还记得之前的对话。
 * 如果你想连记忆一起清,需要后端加个清memory的接口。
 */
function restartGame() {
  saveFavor(GAME_START_FAVOR);

  // 换一个新的游戏会话ID:后端 ChatMemory 按 conversationId 存记忆,
  // 换ID后 AI 就不会再带着上一局的历史,相当于后端一起重开
  gameConversationId = 'game-' + genId();
  currentConversationId = gameConversationId;

  // 隐藏遮罩和通关提示
  gameFailMaskEl.hidden = true;
  successTipEl.hidden = true;

  // 清掉消息区,重置进度条
  gameMessagesEl.innerHTML = '';
  renderGameMessage('ai', '(她还在生气,但给了你一次机会...)');
  updateFavorBar(GAME_START_FAVOR, 0);
}

// ===================== 事件绑定 =====================
enterGameBtn.addEventListener('click', enterGame);
gameBackBtn.addEventListener('click', backToWelcome);
gameSendBtn.addEventListener('click', sendGame);
closeSuccessTipBtn.addEventListener('click', () => { successTipEl.hidden = true; });
gameRestartBtn.addEventListener('click', restartGame);
gameInputEl.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendGame();
  }
});
gameInputEl.addEventListener('input', autoResizeGame);
