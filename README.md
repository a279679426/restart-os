# 人生重启 OS

**简体中文** · [English](README.en.md) · [项目详情](https://a279679426.github.io/restart-os.html)

## 转行前，怎样用一周的小任务验证职业选择？

把一次职业选择拆成事实、假设和下一次小实验。用过去做过的事支撑能力判断，再用任务结果修正方向。

```mermaid
flowchart LR
  A["经历与目标"] --> B["能力证据"] --> C["待验证假设"] --> D["小任务"] --> E["结果复盘"]
```

## 快速开始

用 Node.js 24 运行原则卡片检查。仓库包含分析逻辑和页面源码，启动完整网站还需要托管环境。

```sh
npm ci
node --test tests/principle-quality.test.mjs
```

用「我想从开发转向培训，每周能抽出四小时」作例子。对照 `app/lib/engine.ts` 和原则卡片，检查哪些经历能支持这个判断，再设计一次四小时内可完成的试讲。

## 使用说明

完整测试中 20 项通过，4 项受缺失文件影响。启动前需恢复 `.openai/hosting.json`、`build/sites-vite-plugin`、`.env.example` 和 `public/book-covers/`，并配置 Workers 绑定及模型服务。

## 相关文件

[docs/analysis-engine.md](docs/analysis-engine.md) · [app/lib/principles.ts](app/lib/principles.ts) · [app/restart-os.tsx](app/restart-os.tsx) · [WINDOWS-部署说明.md](WINDOWS-%E9%83%A8%E7%BD%B2%E8%AF%B4%E6%98%8E.md)
