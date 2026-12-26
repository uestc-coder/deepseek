/**
 * 页面逻辑:负责左侧会话列表的增删切换、聊天区渲染、
 * 以及把每个会话的消息按 conversationId 存进 localStorage,
 * 刷新或切回旧会话时能原样回显。
 * 接口地址仍然只从 api.js 里调用,本文件不关心。
 */

// ===================== DOM 元素 =====================
const welcomeEl = document.getElementById('welcome');
const chatAppEl = document.getElementById('chatApp');
const enterBtn = document.getElementById('enterBtn');
const enterServiceBtn = document.getElementById('enterServiceBtn');
const logoutBtn = document.getElementById('logoutBtn');
const messagesEl = document.getElementById('messages');
const inputEl = document.getElementById('input');
const sendBtn = document.getElementById('send');
const stopBtn = document.getElementById('stop');
const modeEl = document.getElementById('mode');
const attachBtn = document.getElementById('attachBtn');
const chatFileInput = document.getElementById('chatFileInput');
const attachBar = document.getElementById('attachBar');
const attachList = document.getElementById('attachList');
const sessionListEl = document.getElementById('sessionList');
const newChatBtn = document.getElementById('newChat');
const headerTitleEl = document.querySelector('.chat-panel header h1');

let controller = null; // AbortController,用于"停止生成"
let entered = false;   // 是否已点过"进入",防止初始化跑两遍

// 当前模式: 'chat'=DeepSeek普通聊天  'service'=图书助手
// 图书助手复用同一个聊天界面,只换接口路径、标题、会话存储key
let currentMode = 'chat';

// ===================== 普通聊天附件 =====================
const MAX_ATTACH_COUNT = 5;
const MAX_ATTACH_SIZE = 100 * 1024 * 1024; // 100MB
let pendingFiles = []; // [{ file, previewUrl }]

function isImageFile(file) {
  return (file.type || '').startsWith('image/') || /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(file.name || '');
}

/** 重新渲染输入框上方的附件预览条 */
function renderPendingFiles() {
  attachList.innerHTML = '';
  pendingFiles.forEach((item, idx) => {
    const chip = document.createElement('span');
    chip.className = 'attach-chip';

    if (item.previewUrl) {
      const img = document.createElement('img');
      img.src = item.previewUrl;
      img.alt = item.file.name;
      chip.appendChild(img);
    }

    const name = document.createElement('span');
    name.className = 'attach-name';
    name.textContent = item.file.name;
    name.title = item.file.name;
    chip.appendChild(name);

    const rm = document.createElement('button');
    rm.type = 'button';
    rm.className = 'attach-remove';
    rm.title = '移除';
    rm.textContent = '×';
    rm.addEventListener('click', () => removePendingFile(idx));
    chip.appendChild(rm);

    attachList.appendChild(chip);
  });
  attachBar.hidden = pendingFiles.length === 0;
}

/** 选完文件后加入待发送列表(限制数量和大小) */
function addPendingFiles(fileList) {
  const files = Array.from(fileList || []);
  for (const file of files) {
    if (pendingFiles.length >= MAX_ATTACH_COUNT) {
      alert(`最多添加 ${MAX_ATTACH_COUNT} 个文件`);
      break;
    }
    if (file.size > MAX_ATTACH_SIZE) {
      alert(`文件「${file.name}」超过 100MB,已跳过`);
      continue;
    }
    const previewUrl = isImageFile(file) ? URL.createObjectURL(file) : '';
    pendingFiles.push({ file, previewUrl });
  }
  renderPendingFiles();
}

function removePendingFile(idx) {
  const [removed] = pendingFiles.splice(idx, 1);
  if (removed && removed.previewUrl) URL.revokeObjectURL(removed.previewUrl);
  renderPendingFiles();
}

function clearPendingFiles() {
  pendingFiles.forEach(item => { if (item.previewUrl) URL.revokeObjectURL(item.previewUrl); });
  pendingFiles = [];
  renderPendingFiles();
}

// ===================== 进入 / 退出 =====================
/** 从欢迎页进入聊天页:只切显隐,不清 localStorage,退出后数据还在 */
async function enterChat() {
  currentMode = 'chat';
  enterMode('DeepSeek AI 对话');
}

/** 进入图书助手模式(复用同一个聊天界面) */
async function enterService() {
  currentMode = 'service';
  enterMode('图书助手');
}

/** 进入 ChatPDF 模式(复用同一个聊天界面,紫色主题) */
async function enterPdf() {
  currentMode = 'chatpdf';
  enterMode('ChatPDF');
}

/**
 * 选完 PDF 文件后触发上传。
 * 前端先做两层校验(后缀 + 大小),再调 API.uploadPdf。
 * 上传状态显示在顶部 pdfStatus 那行,不进聊天气泡(避免污染聊天历史)。
 */
async function handlePdfUpload(file) {
  if (!file) return;

  // 第一层:只允许 PDF
  if (!file.name.toLowerCase().endsWith('.pdf')) {
    alert('只支持 PDF 文件');
    return;
  }
  // 第二层:大小限制 100MB
  if (file.size > 100 * 1024 * 1024) {
    alert('文件不能超过 100MB');
    return;
  }

  const statusEl = document.getElementById('pdfStatus');
  statusEl.hidden = false;
  statusEl.textContent = '上传中...';

  try {
    await API.uploadPdf(file);
    // 后端不返回文件名,直接用本地文件名;后端没有删除接口,"移除"按钮不显示
    statusEl.textContent = '已上传: ' + file.name;
  } catch (e) {
    statusEl.textContent = '上传失败: ' + e.message;
  }
}

/** 通用的"进入某模式"逻辑 */
async function enterMode(title) {
  welcomeEl.hidden = true;
  chatAppEl.hidden = false;
  headerTitleEl.textContent = title;
  // 同步浏览器标签页标题(只留文字部分,去掉 emoji)
  document.title = title.replace(/^[^\u4e00-\u9fa5\w]+/, '').trim();

  // 图书助手模式:给 body 加个 class,CSS 里靠它把主题色切成橙色
  document.body.classList.toggle('service-mode', currentMode === 'service');
  // ChatPDF 模式:给 body 加 chatpdf-mode 类,CSS 里把主题切成紫色
  document.body.classList.toggle('chatpdf-mode', currentMode === 'chatpdf');

  // PDF 上传条:只有 chatpdf 模式才显示,其他模式藏起来
  document.getElementById('pdfBar').hidden = (currentMode !== 'chatpdf');

  // 附件按钮:只有普通聊天模式显示,其他模式隐藏并清空待发附件
  attachBtn.hidden = (currentMode !== 'chat');
  if (currentMode !== 'chat') clearPendingFiles();

  // 侧边栏底部提示卡片,按模式换文字
  document.getElementById('tipText').textContent =
    currentMode === 'service' ? '可以问"有什么科幻书""帮我买一本三体"'
    : currentMode === 'chatpdf' ? '先上传PDF,再问文档里的问题'
    : '按 Enter 发送,可点回形针添加图片/文件';

  // 功能介绍卡,按模式换内容
  if (currentMode === 'service') {
    document.getElementById('featureEmoji').textContent = '📚';
    document.getElementById('featureTitle').textContent = '图书助手';
    document.getElementById('featureDesc').textContent = '搜书、查书、下单,温柔贴心';
  } else if (currentMode === 'chatpdf') {
    document.getElementById('featureEmoji').textContent = '📄';
    document.getElementById('featureTitle').textContent = 'ChatPDF';
    document.getElementById('featureDesc').textContent = '上传PDF,问文档里的任何问题';
  } else {
    document.getElementById('featureEmoji').textContent = '💬';
    document.getElementById('featureTitle').textContent = 'DeepSeek 对话';
    document.getElementById('featureDesc').textContent = '智能问答,有什么都能聊';
  }

  // 图书助手和 ChatPDF 都只有固定一种输出方式,流式/普通选择器没意义,隐藏掉
  modeEl.parentElement.style.display = (currentMode === 'service' || currentMode === 'chatpdf') ? 'none' : '';

  // 切换模式时,重新加载当前模式的会话列表(普通聊天和图书助手各自独立)
  sessions = loadSessions();

  // 模式切换时,把已初始化标记重置,让下面的初始化逻辑重跑
  entered = false;
  if (entered) return;
  entered = true;

  // 切换模式时,换一套会话存储(普通聊天和图书助手互不干扰)
  // 但为了复用现有 loadSessions/saveSessions,直接改 localStorage key
  // 见下面 SESSIONS_KEY / ACTIVE_KEY 的动态读取

  // 首次进入:先尽量从后端拉会话列表,拉不到就用本地缓存的
  await fetchSessionsFromServer();

  // 优先恢复上次激活的会话(纯内存,刷新浏览器就没了),没有就新建一个
  if (sessions.length && sessions.some(s => s.id === lastActiveSession)) {
    switchSession(lastActiveSession);
  } else {
    createSession();
  }
}

/** 退出回欢迎页:如果正在生成消息,先中断请求 */
function logout() {
  if (controller) controller.abort();
  chatAppEl.hidden = true;
  welcomeEl.hidden = false;
}

// ===================== 会话状态 =====================
// sessions:会话元数据列表 [{ id, title, messages: [{role, text}] }]
//   - 标题、ID 来自后端 /ai/chat/history/{type}(后端未实现时回退本地生成)
//   - messages 是"本地缓存":后端 /ai/chat/history/{type}/{chatId} 拉到消息后
//     先存进这里,以后切换同一个会话直接用缓存,不用重复请求
//
// 重要:这里只用内存变量,不写 localStorage。
// 退出再进(不刷新页面)→ 内存还在,会话和消息都在;
// 刷新浏览器(F5)→ 内存清空,从头开始。

// 不同模式用不同的内存数组,普通聊天和图书助手互不干扰
let chatSessions = [];   // DeepSeek 普通聊天的会话
let serviceSessions = []; // 图书助手的会话
let chatpdfSessions = []; // ChatPDF 的会话
let lastActiveSession = null; // 当前模式上次激活的会话ID(内存)

function loadSessions() {
  if (currentMode === 'service') return serviceSessions;
  if (currentMode === 'chatpdf') return chatpdfSessions;
  return chatSessions;
}

function saveSessions() {
  // 纯内存模式,sessions 数组直接就是数据源,不用写 localStorage
  // 但 sessions 是引用,切换模式时要把它存回对应的数组
  if (currentMode === 'service') {
    serviceSessions = sessions;
  } else if (currentMode === 'chatpdf') {
    chatpdfSessions = sessions;
  } else {
    chatSessions = sessions;
  }
}

// 后端 /ai/chat/history/{type} 的 type 参数:
// 图书助手 'service';ChatPDF 对应后端 TypeContant.FILE_TYPE = 'pdf';普通聊天 'chat'
function getHistoryType() {
  if (currentMode === 'service') return 'service';
  if (currentMode === 'chatpdf') return 'pdf';
  return 'chat';
}

let sessions = loadSessions();
let currentConversationId = null; // 当前会话ID,api.js 发请求时会自动带上

// ===================== 本浏览器创建的会话归属 =====================
// 没有登录,后端的历史列表接口返回的是全局所有会话ID。
// 这里把本浏览器创建过的会话ID记在 localStorage,拉列表时只保留自己的,
// 避免同时开多个浏览器时互相看到对方的会话,删除后也不会被后端列表带回来。
const OWNED_KEY_PREFIX = 'deepseek_owned_sessions_';

function getOwnedIds() {
  try {
    const raw = localStorage.getItem(OWNED_KEY_PREFIX + getHistoryType());
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch (e) {
    return [];
  }
}

function saveOwnedIds(ids) {
  try {
    localStorage.setItem(OWNED_KEY_PREFIX + getHistoryType(), JSON.stringify([...new Set(ids)]));
  } catch (e) { /* 忽略存储异常 */ }
}

function addOwnedId(id) {
  const ids = getOwnedIds();
  if (!ids.includes(id)) {
    ids.push(id);
    saveOwnedIds(ids);
  }
}

function removeOwnedId(id) {
  saveOwnedIds(getOwnedIds().filter(x => x !== id));
}

function getActiveSession() {
  return sessions.find(s => s.id === currentConversationId);
}

function genId() {
  return (crypto.randomUUID)
    ? crypto.randomUUID()
    : 'c-' + Date.now() + '-' + Math.random().toString(36).slice(2);
}

/**
 * 从后端拉会话列表(/ai/chat/history/{type})。
 * 后端实际返回: 纯字符串数组 ["会话ID1", "会话ID2", ...],没有 title。
 * 拉到了就用后端的(以 ID 为准),拉不到就保持现在的本地列表不动,
 * 保证后端没写完之前页面照样能聊天。
 */
async function fetchSessionsFromServer() {
  try {
    const list = await API.sessionList(getHistoryType());
    if (!Array.isArray(list)) return;
    // 后端返回全局会话ID(没有按用户区分),这里只保留本浏览器创建过的ID
    const owned = getOwnedIds();
    // 合并模式:本地已有的会话(尤其有消息的)永远保留,不被后端列表覆盖掉;
    // 只把后端返回、但本地还没有的会话ID补进来。
    list.forEach(id => {
      if (!owned.includes(id)) return;
      if (!sessions.some(s => s.id === id)) {
        sessions.push({ id, title: '会话 ' + id.slice(0, 8), messages: [] });
      }
    });
    saveSessions();
  } catch (e) {
    // 后端还没实现,静默回退到本地列表
  }
}

/** 新建一个会话并切换过去 */
function createSession() {
  const session = { id: genId(), title: '新会话', messages: [] };
  addOwnedId(session.id); // 记成本浏览器创建的会话
  sessions.unshift(session);
  saveSessions();
  switchSession(session.id);
}

/**
 * 切换到指定会话:刷新左侧高亮,并尽量从后端拉这个会话的历史消息。
 * 拉到了就用后端的;拉不到就用本地缓存(首次进新会话时是空的,显示欢迎语)。
 * 后端返回 List<Map<String,String>>,每条 Map 的 key 是角色(user/assistant),value 是消息文字:
 *   [{ "user": "你好" }, { "assistant": "好的" }, ...]
 * 需要从 Map 里取出 key 当角色、value 当内容,映射成前端 {role, text} 再渲染。
 */
async function switchSession(id) {
  currentConversationId = id;
  lastActiveSession = id; // 纯内存模式,刷新就清
  renderSessionList();
  renderMessages(); // 先用本地缓存立刻回显,不等网络

  try {
    const msgs = await API.sessionMessages(id, getHistoryType());
    // 请求返回时用户可能已经切到别的会话,只更新仍然属于当前会话的数据
    if (currentConversationId !== id) return;
    const session = getActiveSession();
    if (Array.isArray(msgs) && session) {
      // 后端格式: [{ "user": "文字" }, { "assistant": "文字" }]
      // 取每个对象的第一个 key 当角色、第一个 value 当文字,映射成前端 {role, text}
      session.messages = msgs.map(m => {
        const keys = Object.keys(m);
        if (keys.length === 0) return { role: 'ai', text: '' };
        const type = (keys[0] || '').toUpperCase();
        return {
          role: type === 'USER' ? 'user' : 'ai',
          text: m[keys[0]] || ''
        };
      });
      saveSessions();
      renderMessages();
    }
  } catch (e) {
    // 后端未实现,继续用本地缓存
  }
}

/** 删除一个会话 */
function deleteSession(id) {
  removeOwnedId(id); // 同步移出本浏览器的会话归属,刷新后后端的全局列表不会把它带回来
  sessions = sessions.filter(s => s.id !== id);
  saveSessions();
  if (id === currentConversationId) {
    // 删的是当前会话:列表空了就新建一个,否则切到列表第一个
    if (sessions.length === 0) {
      createSession();
    } else {
      switchSession(sessions[0].id);
    }
  } else {
    renderSessionList();
  }
}

// ===================== 左侧会话列表渲染 =====================
function renderSessionList() {
  sessionListEl.innerHTML = '';
  sessions.forEach(s => {
    const item = document.createElement('div');
    item.className = 'session-item' + (s.id === currentConversationId ? ' active' : '');

    const title = document.createElement('span');
    title.className = 'title';
    title.textContent = s.title;
    item.appendChild(title);

    const del = document.createElement('button');
    del.className = 'del';
    del.textContent = '×';
    del.title = '删除该会话';
    del.addEventListener('click', (e) => {
      e.stopPropagation(); // 防止点删除时触发切换
      deleteSession(s.id);
    });
    item.appendChild(del);

    item.addEventListener('click', () => switchSession(s.id));
    sessionListEl.appendChild(item);
  });

  // 会话列表为空时,显示居中的空状态提示 + 快捷问题按钮,不再是一片死灰
  if (sessions.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'session-empty';
    const emoji = currentMode === 'service' ? '📚'
               : currentMode === 'chatpdf' ? '📄'
               : '💬';
    const subs = currentMode === 'service'
      ? ['有什么科幻书推荐?', '《三体》多少钱?', '帮我买一本三体', '我有哪些订单?']
      : currentMode === 'chatpdf'
        ? ['帮我总结这份 PDF 的主要内容', '这份文档的核心观点是什么?', '帮我提取里面的关键数据']
        : ['写一首关于秋天的诗', '帮我总结一段话', '什么是机器学习', '讲个笑话'];
    empty.innerHTML = `
      <div class="empty-emoji">${emoji}</div>
      <div class="empty-text">还没有会话</div>
      <div class="empty-sub">点下面的问题直接开始</div>
    `;
    // 快捷问题按钮(点一下直接发送)
    subs.forEach(text => {
      const btn = document.createElement('button');
      btn.className = 'empty-question';
      btn.textContent = text;
      btn.onclick = () => {
        inputEl.value = text;
        send();
      };
      empty.appendChild(btn);
    });
    sessionListEl.appendChild(empty);
  }
}

// ===================== 消息区渲染 =====================
/** 把时间戳格式化成 HH:MM(今天) / 昨天 HH:MM / M月d日 HH:MM */
function formatTime(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const hm = pad(d.getHours()) + ':' + pad(d.getMinutes());

  // 是不是今天
  const isToday = d.toDateString() === now.toDateString();
  if (isToday) return hm;

  // 是不是昨天
  const yesterday = new Date(now.getTime() - 86400000);
  if (d.toDateString() === yesterday.toDateString()) return '昨天 ' + hm;

  // 更早: M月d日 HH:MM
  return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + hm;
}

function addMessage(role, text, time) {
  const div = document.createElement('div');
  div.className = `msg ${role}`;

  // AI 气泡左边加一个小圆头像(按当前模式选 emoji)
  if (role === 'ai') {
    const avatar = document.createElement('div');
    const emoji = currentMode === 'service' ? '📚'
               : currentMode === 'chatpdf' ? '📄'
               : '🤖';
    avatar.className = `avatar avatar-${currentMode}`;
    avatar.textContent = emoji;
    div.appendChild(avatar);
  }

  const bubble = document.createElement('div');
  bubble.className = 'bubble';
  bubble.textContent = text;
  div.appendChild(bubble);

  // 如果有时间,在气泡下面加一行小字
  if (time) {
    const timeEl = document.createElement('div');
    timeEl.className = 'msg-time';
    timeEl.textContent = formatTime(time);
    div.appendChild(timeEl);
  }

  messagesEl.appendChild(div);
  scrollBottom();
  return bubble;
}

/** 把当前会话的历史消息全部画出来(切换会话/刷新页面时调用) */
function renderMessages() {
  messagesEl.innerHTML = '';
  const session = getActiveSession();
  if (!session) return;

  // 空会话:显示欢迎卡片(大标题+快捷按钮),不发硬编码的"欢迎语"消息
  if (session.messages.length === 0) {
    showWelcomeCard();
    return;
  }

  // 有消息:画出所有历史消息(卡片已随 innerHTML='' 清掉)
  session.messages.forEach(m => addMessage(m.role, m.text, m.time));
}

/** 空会话时显示欢迎卡片,按模式填充标题和快捷建议 */
function showWelcomeCard() {
  // 按当前模式挑文案(service=图书助手 / chatpdf=PDF 助手 / 默认=DeepSeek 聊天)
  let emoji = '✨', title = '你好,我是 DeepSeek', sub = '有什么我可以帮你的?';
  let suggests = ['写一首关于秋天的诗', '帮我总结一段话', '什么是机器学习'];

  if (currentMode === 'service') {
    emoji = '📚';
    title = '亲,我是墨香书店的小墨';
    sub = '想看点什么书?我帮你挑';
    suggests = ['有什么科幻书推荐?', '《三体》多少钱?', '帮我买一本三体', '我有哪些订单?'];
  } else if (currentMode === 'chatpdf') {
    emoji = '📄';
    title = '你好,我是你的 PDF 助手';
    sub = '先在上方上传一份 PDF,再问文档里的问题';
    suggests = ['帮我总结这份 PDF 的主要内容', '这份文档的核心观点是什么?', '帮我提取里面的关键数据'];
  }

  // 动态建卡片(renderMessages 会 innerHTML='' 清空整个消息区,所以每次重建)
  const card = document.createElement('div');
  card.className = 'welcome-card';
  card.innerHTML = `
    <div class="welcome-emoji">${emoji}</div>
    <div class="welcome-title">${title}</div>
    <div class="welcome-sub">${sub}</div>
    <div class="welcome-suggests"></div>
  `;

  const box = card.querySelector('.welcome-suggests');
  suggests.forEach(text => {
    const btn = document.createElement('button');
    btn.className = 'suggest-btn';
    btn.textContent = text;
    btn.onclick = () => {
      inputEl.value = text;
      send();
    };
    box.appendChild(btn);
  });

  messagesEl.appendChild(card);
}

function scrollBottom() {
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

// ===================== 发送消息 =====================
async function send() {
  const typed = inputEl.value.trim();
  // 仅普通聊天模式会带到附件,其他模式待发列表已被清空
  const filesToSend = pendingFiles.map(item => item.file);
  if ((!typed && filesToSend.length === 0) || controller) return;

  const prompt = typed || '请分析我发送的内容';
  const displayText = filesToSend.length
    ? `${typed || '[已发送文件]'}\n附件:${filesToSend.map(f => f.name).join('、')}`
    : typed;

  const session = getActiveSession();
  // 第一条用户消息拿来当会话标题(截前15个字),之后不再改
  if (session.messages.length === 0) {
    session.title = prompt.slice(0, 15);
    saveSessions();
    renderSessionList();
  }

  session.messages.push({ role: 'user', text: displayText, time: Date.now() });
  saveSessions();
  addMessage('user', displayText, Date.now());
  inputEl.value = '';
  autoResize();
  clearPendingFiles();

  const bubble = addMessage('ai', '思考中...');
  bubble.classList.add('thinking');
  sendBtn.disabled = true;
  stopBtn.hidden = false;
  controller = new AbortController();

  try {
    if (currentMode === 'service') {
      // 图书助手:后端 /ai/service/chat 返回 Flux<String>,流式显示(AI 内部自己调 tool)
      let started = false;
      let answer = '';
      await API.serviceChat(prompt, (chunk) => {
        if (!started) { bubble.classList.remove('thinking'); bubble.textContent = ''; started = true; }
        answer += chunk;
        bubble.textContent = answer;
        scrollBottom();
      }, controller.signal);
      bubble.classList.remove('thinking');
      if (!started) answer = '(空回复)';
      bubble.textContent = answer;
      session.messages.push({ role: 'ai', text: answer, time: Date.now() });
    } else if (currentMode === 'chatpdf') {
      // ChatPDF:后端只有流式接口 /ai/chat/pdf/chat
      let started = false;
      let answer = '';
      await API.chatPdfFlux(prompt, (chunk) => {
        if (!started) { bubble.classList.remove('thinking'); bubble.textContent = ''; started = true; }
        answer += chunk;
        bubble.textContent = answer;
        scrollBottom();
      }, controller.signal);
      if (!started) answer = '(空回复)';
      bubble.textContent = answer;
      session.messages.push({ role: 'ai', text: answer, time: Date.now() });
    } else if (modeEl.value === 'flux') {
      // 普通聊天 - 流式接口:边收到内容边追加显示
      let started = false;
      let answer = '';
      await API.chatFlux(prompt, filesToSend, (chunk) => {
        if (!started) { bubble.classList.remove('thinking'); bubble.textContent = ''; started = true; }
        answer += chunk;
        bubble.textContent = answer;
        scrollBottom();
      }, controller.signal);
      if (!started) answer = '(空回复)';
      bubble.textContent = answer;
      session.messages.push({ role: 'ai', text: answer, time: Date.now() });
    } else {
      // 普通聊天 - 普通接口:等待完整结果一次显示
      const answer = await API.chatString(prompt, filesToSend, controller.signal);
      bubble.textContent = answer || '(空回复)';
      session.messages.push({ role: 'ai', text: bubble.textContent, time: Date.now() });
    }
    saveSessions();
  } catch (err) {
    if (err.name === 'AbortError') {
      bubble.textContent += '\n(已停止)';
    } else {
      bubble.textContent = `出错了:${err.message}\n请确认后端服务(8080端口)已启动`;
    }
    saveSessions();
  } finally {
    bubble.classList.remove('thinking');
    controller = null;
    sendBtn.disabled = false;
    stopBtn.hidden = true;
    scrollBottom();
  }
}

/** 停止生成(中断请求) */
function stop() {
  if (controller) controller.abort();
}

/** 输入框自动增高 */
function autoResize() {
  inputEl.style.height = 'auto';
  inputEl.style.height = Math.min(inputEl.scrollHeight, 150) + 'px';
}

// ===================== 事件绑定 =====================
sendBtn.addEventListener('click', send);
stopBtn.addEventListener('click', stop);
newChatBtn.addEventListener('click', createSession);
enterBtn.addEventListener('click', enterChat);
enterServiceBtn.addEventListener('click', enterService);
document.getElementById('enterPdfBtn').addEventListener('click', enterPdf);
logoutBtn.addEventListener('click', logout);

// ChatPDF:选完文件后触发上传
document.getElementById('pdfInput').addEventListener('change', (e) => {
  handlePdfUpload(e.target.files[0]);
  e.target.value = ''; // 清空,下次选同一个文件还能触发 change
});

// 普通聊天:选完附件后加入待发送列表(不立即上传)
chatFileInput.addEventListener('change', (e) => {
  addPendingFiles(e.target.files);
  e.target.value = ''; // 清空,下次选同一个文件还能触发 change
});
inputEl.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    send();
  }
});
inputEl.addEventListener('input', autoResize);

// 启动时停在欢迎页,点"进入"才初始化会话(见 enterChat)
