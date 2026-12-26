# DeepSeek AI 助手（Spring Boot + Spring AI 全栈项目）

一个基于 Spring Boot + Spring AI 的 AI 对话项目：后端接入 OpenAI 兼容接口的大模型，前端是纯 HTML/CSS/JS 页面，用 nginx 托管并反向代理到后端。

## 目录结构

- `src/`：后端代码（Spring Boot 4 + Spring AI 2 + MyBatis-Plus + MySQL）
- `frontend/`：前端页面（纯 HTML + CSS + JS，含图书助手接口文档）
- `nginx/nginx.conf`：nginx 配置（90 端口托管前端，`/ai/` 反向代理到后端 8080）
- `pom.xml`：Maven 依赖配置

## 功能

- 普通 AI 对话（流式输出、会话历史、支持上传图片/文件）
- AI 角色扮演小游戏
- 图书助手（工具调用：查书、查订单、下单）
- ChatPDF（上传 PDF 后问答）

## 本地运行

1. 安装 JDK 17+、Maven、MySQL
2. 建库 `deepseek_app`，按 `src/main/java/luoyinfu/deepseek/entity` 里的实体建表（books / orders / order_items）
3. 设置环境变量 `DASHSCOPE_API_KEY`（大模型 API Key，代码里不写明文）
4. 数据库账号密码在 `src/main/resources/application.yml`，改成自己本机的配置
5. 启动后端：运行 `DeepseekApplication`，或执行 `mvn spring-boot:run`，端口 8080
6. 部署前端：把 `frontend/` 下的文件放到 nginx 的 `html/deepseek/` 目录，把 `nginx/nginx.conf` 覆盖到 nginx 的 `conf/` 目录，启动 nginx 后访问 `http://localhost:90/deepseek/`

## 说明

- API Key 通过环境变量 `${DASHSCOPE_API_KEY}` 读取，仓库中没有任何密钥。
- `target/`、`.idea/`、`pdf.properties`、`vectorstore.json` 等本地生成文件已被 `.gitignore` 忽略。