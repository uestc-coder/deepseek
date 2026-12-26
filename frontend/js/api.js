/**
 * ======================= 统一接口层 =======================
 * 前端所有后端接口都集中在这里定义,页面逻辑(main.js)只调用 API.xxx。
 * 以后后端新增接口时,只需照着下面的格式在 API 里加一个方法即可,
 * 页面其他代码完全不用动。
 *
 * 说明:页面由 nginx(端口 90)托管,/ai/ 开头的请求会被 nginx
 * 原样转发到后端 http://localhost:8080/ai/xxx,
 * 所以这里不用写 IP 和端口,也不存在跨域问题。
 */

// 后端接口基础路径:走 nginx 代理保持空字符串即可(不要改成 http://localhost:8080)
const BASE_URL = '';

/**
 * 通用 POST 请求:body 为 JSON 对象,返回解析后的 JSON。
 * 用于游戏聊天(/ai/game/chat),因为 prompt 是 JSON 请求体,
 * 不像 GET 那样拼在 URL 上(避免长文本被 URL 长度限制截断)。
 * userId / conversationId 仍走 query 拼在 URL 后面(和 GET 接口保持一致)。
 */
async function postJson(url, body) {
  const resp = await fetch(withUserId(url), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {})
  });
  if (!resp.ok) {
    throw new Error(`请求失败(HTTP ${resp.status})`);
  }
  return resp.json();
}

// ======================= 用户标识 =======================
// 目的:让后端能记住"这是谁"。首次访问时生成一个唯一 ID 存到 localStorage,
// 以后每次刷新、关掉浏览器再打开,都是同一个人,后端就不会把他当成新用户。
const USER_ID_KEY = 'deepseek_user_id';

/** 获取当前用户的唯一标识:本地有就用本地的,没有就生成一个新的并存起来 */
function getUserId() {
  let id = localStorage.getItem(USER_ID_KEY);
  if (!id) {
    // 优先用浏览器自带的 UUID,旧浏览器退化成时间戳+随机数
    id = (crypto.randomUUID)
      ? crypto.randomUUID()
      : 'u-' + Date.now() + '-' + Math.random().toString(36).slice(2);
    localStorage.setItem(USER_ID_KEY, id);
  }
  return id;
}

/**
 * 给请求地址统一带上 userId 和 conversationId 两个参数。
 * 后端用 @RequestParam 从 URL 上取,所以拼在 query 里最稳。
 * - userId: 代表"这个人",固定不变,后端以后可按人隔离数据
 * - conversationId: 代表"当前这段对话",左侧每点一个会话就变一个,
 *   后端的 ChatMemory 按它读写记忆,不同会话之间记忆互不串
 *
 * currentConversationId 由 main.js 在切换会话时赋值,这里只负责读取拼接。
 * 已经有 ? 的地址用 & 接着拼,没有就用 ? 开头。
 */
function withUserId(url) {
  url += (url.includes('?') ? '&' : '?') + 'userId=' + encodeURIComponent(getUserId());
  if (typeof currentConversationId === 'string' && currentConversationId) {
    url += '&conversationId=' + encodeURIComponent(currentConversationId);
  }
  return url;
}

/** 通用 GET 请求:返回文本内容 */
async function request(url, signal) {
  const resp = await fetch(withUserId(url), { signal });
  if (!resp.ok) {
    throw new Error(`请求失败(HTTP ${resp.status})`);
  }
  return resp.text();
}

/** 通用 GET 请求:返回解析后的 JSON 对象 */
async function jsonRequest(url) {
  const resp = await fetch(withUserId(url));
  if (!resp.ok) {
    throw new Error(`请求失败(HTTP ${resp.status})`);
  }
  return resp.json();
}

/** 浏览器识别不出文件类型时,按扩展名兜底补齐 MIME(后端 MimeType.valueOf 不能为 null/空) */
const MIME_BY_EXT = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif',
  webp: 'image/webp', bmp: 'image/bmp', svg: 'image/svg+xml',
  pdf: 'application/pdf', txt: 'text/plain', md: 'text/markdown',
  csv: 'text/csv', json: 'application/json',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
};

function normalizeFile(file) {
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  const type = file.type || MIME_BY_EXT[ext] || 'application/octet-stream';
  return type === file.type ? file : new File([file], file.name, { type });
}

/** 普通聊天带文件的 multipart 表单:后端字段名是 files */
function buildFilesForm(files) {
  const form = new FormData();
  (files || []).forEach(f => form.append('files', normalizeFile(f)));
  return form;
}

/** 读取 fetch 响应流,每收到一段就调用 onChunk */
async function readStreamBody(resp, onChunk) {
  const reader = resp.body.getReader();
  const decoder = new TextDecoder('utf-8');
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    onChunk(decoder.decode(value, { stream: true }));
  }
}

/**
 * 通用流式 GET 请求:每收到一段数据就调用一次 onChunk(chunk)
 * signal 可选,传入 AbortController.signal 用于"停止生成"
 */
async function streamRequest(url, onChunk, signal) {
  const resp = await fetch(withUserId(url), { signal });
  if (!resp.ok) {
    throw new Error(`请求失败(HTTP ${resp.status})`);
  }
  await readStreamBody(resp, onChunk);
}

/** 不带文件的 POST 请求(普通聊天接口现在只支持 POST):返回完整文本 */
async function postRequest(url, signal) {
  const resp = await fetch(withUserId(url), { method: 'POST', signal });
  if (!resp.ok) {
    throw new Error(`请求失败(HTTP ${resp.status})`);
  }
  return resp.text();
}

/** 不带文件的 POST 流式请求:每收到一段数据就调用 onChunk */
async function streamPostNoBody(url, onChunk, signal) {
  const resp = await fetch(withUserId(url), { method: 'POST', signal });
  if (!resp.ok) {
    throw new Error(`请求失败(HTTP ${resp.status})`);
  }
  await readStreamBody(resp, onChunk);
}

/** 带文件的 POST multipart 请求:files 非空时走这个,返回完整文本 */
async function postFilesRequest(url, files, signal) {
  const resp = await fetch(withUserId(url), {
    method: 'POST',
    body: buildFilesForm(files),
    signal
  });
  if (!resp.ok) {
    throw new Error(`请求失败(HTTP ${resp.status})`);
  }
  return resp.text();
}

/** 带文件的 POST multipart 流式请求 */
async function streamPostRequest(url, files, onChunk, signal) {
  const resp = await fetch(withUserId(url), {
    method: 'POST',
    body: buildFilesForm(files),
    signal
  });
  if (!resp.ok) {
    throw new Error(`请求失败(HTTP ${resp.status})`);
  }
  await readStreamBody(resp, onChunk);
}

const API = {

  /**
   * 1. 普通对话接口(等全部生成完一次性返回)
   * 无文件: POST /ai/chat/string?prompt=xxx&conversationId=xxx → String
   * 带文件: POST /ai/chat/string?prompt=xxx&conversationId=xxx (multipart/form-data, 字段名 files)
   * files 可选(数组),signal 可选
   */
  chatString(prompt, files, signal) {
    const url = `${BASE_URL}/ai/chat/string?prompt=${encodeURIComponent(prompt)}`;
    if (files && files.length) {
      return postFilesRequest(url, files, signal);
    }
    return postRequest(url, signal);
  },

  /**
   * 2. 流式对话接口(边生成边返回,打字机效果)
   * 无文件: POST /ai/chat/flux?prompt=xxx&conversationId=xxx → Flux<String>
   * 带文件: POST /ai/chat/flux?prompt=xxx&conversationId=xxx (multipart/form-data, 字段名 files)
   * onChunk: 回调函数,每收到一段文字就执行一次
   * 返回值: Promise,流结束时 resolve
   */
  chatFlux(prompt, files, onChunk, signal) {
    const url = `${BASE_URL}/ai/chat/flux?prompt=${encodeURIComponent(prompt)}`;
    if (files && files.length) {
      return streamPostRequest(url, files, onChunk, signal);
    }
    return streamPostNoBody(url, onChunk, signal);
  },

  // =====================================================
  // 历史记录两个接口(后端暂未实现,前端已做好调用,失败会自动回退本地缓存)
  // =====================================================

  /**
   * 3. 查询某个功能模块下的会话列表(左侧那个聊天记录栏)
   * 后端 ChatHistoryController: GET /ai/chat/history/{type} → List<String>
   * type: 功能模块标识,所有模块都走这个接口,只是 type 不同:
   *   'chat'=DeepSeek 聊天 / 'service'=图书助手 / 'pdf'=ChatPDF
   * userId 由 withUserId 自动拼在 URL 后面
   * 实际返回格式: 纯字符串数组 ["会话ID1", "会话ID2", ...]
   *   注意: 后端只返回 ID,不返回 title,前端用 ID 兜底显示
   */
  sessionList(type = 'chat') {
    return jsonRequest(`${BASE_URL}/ai/chat/history/${encodeURIComponent(type)}`);
  },

  /**
   * 4. 查询某个会话的历史消息(点左侧某条记录后回显)
   * 后端有两套路径(注意普通聊天那套的路径里是字面量 type,不是变量):
   *   - 普通聊天 / ChatPDF: GET /ai/chat/history/type/{conversationId}    (ChatHistoryController)
   *   - 图书助手:           GET /ai/service/history/{type}/{chatId}        (ServiceHistoryController)
   * 实际返回格式: [{ "user": "消息内容" }, { "assistant": "消息内容" }, ...]
   */
  sessionMessages(chatId, type = 'chat') {
    const url = type === 'service'
      ? `${BASE_URL}/ai/service/history/service/${encodeURIComponent(chatId)}`
      : `${BASE_URL}/ai/chat/history/type/${encodeURIComponent(chatId)}`;
    return jsonRequest(url);
  },

  // =====================================================
  // 心动小屋(哄女友小游戏)接口
  // =====================================================

  /**
   * 5. 游戏聊天:发一句哄女友的话
   * 后端 GameChartController: GET /ai/game/chat?prompt=xxx&conversationId=xxx → Flux<String>
   *   后端流式返回AI的原始文本,内容是 JSON: {"reply":"……","delta":20}
   *   (Flux<String> 会被拼成一整段文本,所以这里用 request() 等全部收完再解析)
   *   前端自己解析、自己算好感值(见 game.js)
   */
  gameChat(prompt) {
    return request(`${BASE_URL}/ai/game/chat?prompt=${encodeURIComponent(prompt)}`);
  },

  // =====================================================
  // 图书购买助手接口
  // =====================================================

  /**
   * 7. 图书客服聊天:发一句话,AI 内部自动调 tool 查书/下单
   * 后端 ServiceChatController: GET /ai/service/chat?prompt=xxx&conversationId=xxx → Flux<String>
   *   后端流式返回AI回复的纯文本(可能带 tool 调用过程),用 streamRequest 逐段显示
   *   conversationId 由 withUserId 自动拼上
   */
  serviceChat(prompt, onChunk, signal) {
    return streamRequest(`${BASE_URL}/ai/service/chat?prompt=${encodeURIComponent(prompt)}`, onChunk, signal);
  },

  /**
   * 8. ChatPDF 上传文件
   * 后端 FileLoadController: POST /ai/history/pdf/save?id={会话ID}
   *   multipart/form-data,文件字段名 file;id 参数就是当前会话的 conversationId
   *   返回 Result: 成功 {code:1,msg:"success"};失败 {code:0,msg:"文件格式错误"...}
   *   注意:成功/失败 HTTP 状态都是 200,只能靠 body 里的 code 区分
   */
  uploadPdf(file) {
    const form = new FormData();
    // 有些系统识别不出 .pdf 的 MIME,file.type 会是空字符串,
    // 而后端用 file.getContentType().equals("application/pdf") 判断,为空会 NPE;
    // 这里统一重新包一层,保证浏览器一定带上 application/pdf
    const pdfFile = (file.type === 'application/pdf')
      ? file
      : new File([file], file.name, { type: 'application/pdf' });
    form.append('file', pdfFile);
    // 后端要的参数名叫 id(不是 conversationId),所以这里手动拼,不走 withUserId
    const convId = typeof currentConversationId === 'string' ? currentConversationId : '';
    const url = `${BASE_URL}/ai/history/pdf/save?id=${encodeURIComponent(convId)}`;
    // 注意:不要手动设 Content-Type,浏览器会自动加上 multipart boundary
    return fetch(url, {
      method: 'POST',
      body: form
    }).then(async r => {
      if (!r.ok) throw new Error(`上传失败(HTTP ${r.status})`);
      const data = await r.json();
      // 后端 Result.success() 是 code=1,Result.error() 是 code=0
      if (!data || data.code !== 1) {
        throw new Error((data && data.msg) || '上传失败');
      }
      return data;
    });
  },

  /**
   * 9. ChatPDF 流式问答
   * 后端 FileChatController: GET /ai/chat/pdf/chat?prompt=xxx&conversationId=xxx
   *   返回 Flux<String>;conversationId 由 withUserId 自动拼上(和后端 @RequestParam 同名)
   */
  chatPdfFlux(prompt, onChunk, signal) {
    return streamRequest(`${BASE_URL}/ai/chat/pdf/chat?prompt=${encodeURIComponent(prompt)}`, onChunk, signal);
  },

};
