# GitHub Pages 公网部署步骤

## 1. 创建仓库

登录 GitHub，点击右上角 `+` → `New repository`。

建议仓库名：

```text
interview-pilot
```

选择 Public，然后创建。

## 2. 上传文件

将本文件夹中的以下内容全部上传到仓库根目录：

```text
index.html
css/
js/
.nojekyll
README.md
部署指南_GitHubPages公网部署_高分增强版.md
```

## 3. 开启 GitHub Pages

进入仓库：

```text
Settings → Pages
```

设置：

```text
Source: Deploy from a branch
Branch: main
Folder: / (root)
```

点击 Save。

## 4. 访问网站

等待 1-2 分钟，GitHub 会生成公网地址：

```text
https://你的用户名.github.io/interview-pilot/
```

## 5. 测试功能

建议测试：

1. 首页是否正常展示。
2. 新手引导弹窗是否出现。
3. 账号注册/登录是否可用。
4. 模拟面试是否能抽题。
5. 语音输入是否可用。
6. 题库筛选是否可用。
7. 收藏题与错题本是否可用。
8. 保存报告是否可用。
9. 训练日历是否有记录。
10. 数据看板是否能显示图表。

## 注意

语音输入需要浏览器支持 Web Speech API，建议使用 Chrome 或 Edge。GitHub Pages 默认提供 HTTPS，满足语音输入权限要求。
