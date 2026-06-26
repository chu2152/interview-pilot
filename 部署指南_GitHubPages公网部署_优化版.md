# 《面试模拟官 InterviewPilot》GitHub Pages 公网部署指南｜优化版

## 一、为什么这个版本可以用 GitHub Pages

本版本是纯前端静态网站，只有 HTML、CSS、JavaScript 文件，不依赖 Node.js 后端，不需要安装运行环境，也不需要绑定信用卡。

核心功能全部在浏览器端完成：

- 账号注册登录：localStorage 本地保存
- 题库搜索筛选：JavaScript 本地筛选
- 语音输入：浏览器 Web Speech API
- 模拟评分：浏览器端规则评分
- 复盘报告：localStorage 本地保存
- API 接口：浏览器端服务层模拟接口

## 二、上传到 GitHub

1. 打开 GitHub，登录账号。
2. 点击右上角 `+`，选择 `New repository`。
3. 仓库名建议填写：`interview-pilot`。
4. Visibility 选择 `Public`。
5. 点击 `Create repository`。
6. 进入空仓库后，点击 `uploading an existing file`。
7. 将本文件夹内全部内容上传：

```text
index.html
css/styles.css
js/app.js
.nojekyll
README.md
部署指南_GitHubPages公网部署_优化版.md
```

注意：不要只上传文件夹外壳，要保证 `index.html` 在仓库根目录。

## 三、启用 GitHub Pages

1. 进入仓库页面。
2. 点击 `Settings`。
3. 左侧点击 `Pages`。
4. 在 `Build and deployment` 中选择：
   - Source：`Deploy from a branch`
   - Branch：`main`
   - Folder：`/ (root)`
5. 点击 `Save`。
6. 等待 1—3 分钟。
7. 页面会显示网址，格式通常为：

```text
https://你的用户名.github.io/interview-pilot/
```

## 四、测试清单

部署完成后，请用 Chrome 或 Edge 打开网址并测试：

| 功能 | 测试方式 | 是否通过 |
|---|---|---|
| 首页展示 | 访问网址 | ✅ |
| 移动端适配 | 手机打开网址 | ✅ |
| 训练计划 | 生成计划并勾选任务 | ✅ |
| 题库中心 | 搜索、筛选题目 | ✅ |
| 模拟面试 | 选择类型并开始模拟 | ✅ |
| 语音输入 | 点击麦克风并允许权限 | ✅ |
| 提交评分 | 输入回答后提交 | ✅ |
| 生成追问 | 点击生成追问 | ✅ |
| 注册登录 | 注册账号并登录 | ✅ |
| 保存报告 | 保存训练报告 | ✅ |
| 报告导出 | 导出 JSON / CSV | ✅ |
| 技术说明 | 测试浏览器端 API 层 | ✅ |

## 五、提交作业时可以这样说明

本网站采用纯前端静态部署方案，通过 GitHub Pages 发布到公网。为了保证无需绑定信用卡、无需安装服务器环境，同时保留较丰富的交互功能，本项目将账号系统、题库筛选、模拟评分、复盘报告和 API 层设计全部放在浏览器端实现。数据通过 localStorage 保存在用户本地浏览器中，适合作业展示和个人练习。后续如果需要跨设备同步和真实多用户管理，可迁移到 Supabase、MongoDB 或其他云数据库。

## 六、限制说明

- localStorage 数据只保存在当前浏览器，不能跨设备同步。
- 静态版账号系统不等同于真实服务器账号系统。
- 评分为规则评分，不能完全替代人工面试反馈。
- 语音识别依赖浏览器兼容性，建议使用 Chrome 或 Edge。
- 如果需要真实 AI 追问和语音评分，需要后续接入后端或云函数。
