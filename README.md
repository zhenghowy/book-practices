# book-practices

书籍实践的纯本地交互教程。每本书配一套练习，把书里的方法拆成今天就能试的小动作。

- 访问地址：https://zhenghowy.github.io/book-practices/
- GitHub 仓库：https://github.com/zhenghowy/book-practices

## 书目

| 路径 | 内容 |
| --- | --- |
| `index.html` | 书目入口页 |
| `beyond-threshold/` | 门槛练习：《超越生死门》的专注、倒序复盘与内在戒律，8 节课程 + 定心工具 |

## 特点

- 纯静态：无构建步骤，直接由 GitHub Pages 托管。
- 无后端：不使用登录、服务器、数据库、排行榜。
- 数据本地：使用浏览器 `localStorage`，各套练习的存储键互不冲突。
- 可迁移：每套练习的「计划」页支持导出 / 导入 JSON 备份。

## 本地运行

```bash
cd book-practices
python3 -m http.server 4542
```

打开 `http://127.0.0.1:4542/`。

## 内容边界

这些页面是阅读陪伴式练习，不是宗教服务、心理治疗、诊断或医疗建议，也不承诺任何超自然能力。书中涉及的形而上主张属于特定传统，练习本身不复述、也不要求读者先相信。

如果持续情绪低落、失眠、失去兴趣，或出现伤害自己的念头，请尽快联系可信任的人或当地专业心理 / 医疗资源。
