# 魔方练习室

每天一句双语运动短句。北京时间零点更新，35 句轮换。下滑读句子库，点击「进入」打开练习工具。

- 三阶公式库：入门、F2L、OLL、PLL，以及 ZB（ZBLS、ZBLL 精选例题）。支持搜索、收藏、增改、复制和 3D 演示。
- 训练计时器：触碰或按空格开始／停止，练习成绩独立记录。
- 3D 魔方：拖动查看角度，按按钮转层。
- 参赛记录：默认显示两位选手已获授权公开的赛事成绩；访客无需导入。切换「我的记录」可管理个人录入和备份。个人录入、相册和奖状索引**只存在当前浏览器**，不会上传或跨设备同步。已核对的原始公开档案在 `src/data/published-results.json`。
- WCA 自动同步：GitHub Actions 每小时第 17 和 47 分检查中国赛事日历、报名及两位选手的 WCA 正式结果；国内粗饼及可获取的 WCA Live 公开成绩显示为「直播临时」，不计入个人最佳。正式成绩到达后替换对应轮次，赛后七天内若逐次成绩、单次、平均、名次或上标变化，页面列出原值和现值。同步文件为 `public/wca-results.json`。GitHub 可能延迟计划任务；未开放直播时等待来源发布。

```sh
npm ci
npm run dev
node --test tests/cube.test.mjs
npm run build
```

GitHub Pages 使用 `.github/workflows/wca-pages.yml` 发布 `dist/client`。`dist/server` 仍用于 Sites。静态资源使用相对地址，页面使用哈希路由，支持仓库子路径。

字体与开源依赖的许可说明见 `licenses/`（构建产物内）。种子公式的来源链接位于对应详情页；本站不是完整 ZB 公式库。
