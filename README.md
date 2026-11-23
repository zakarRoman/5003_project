# Olist 巴西电商数据分析与后台管理系统

基于 **Olist Brazilian E-Commerce** 真实数据集（近 10 万笔订单、9 张规范化关系表）构建的全栈数据库、SQL 分析与运营管理 Web 应用。

---

## 项目简介与核心特性

- **3NF 关系型数据库（`db/olist.db`）**：依据第三范式设计的 9 张 SQLite 数据表，启用 `PRAGMA foreign_keys = ON`、`CHECK` 约束以及覆盖索引（Covering Indexes），确保数据完整性与亚秒级分析查询性能。
- **SQL 驱动的分析引擎与 REST API（`backend/`）**：基于 FastAPI + Uvicorn 构建，所有分析接口均直接执行参数化 SQLite 查询，并返回 `{ data, sql, execution_ms }`，实现 SQL 逻辑透明可审计。
  - **核心概览（Overview）**：GMV、总订单数、客单价（AOV）、复购率、平均评分、准时送达率与订单状态分布。
  - **月度销售趋势（Sales Trends）**：使用窗口函数 `LAG()` 计算环比增长（MoM Growth），支持按日期、州（State）、商品品类筛选。
  - **RFM 客户分群（RFM Segmentation）**：基于 SQL `NTILE(5)` 对客户最近购买时间（Recency）、购买频次（Frequency）与消费金额（Monetary）进行五分位打分与分群。
  - **商品与卖家分析（Products & Sellers）**：畅销商品/品类排行与卖家综合绩效榜单（营收、订单数、平均评分、准时送达率、运费占比）。
  - **复购与留存分析（Repeat Purchase）**：客户下单频次分布及月度新老客户占比趋势。
- **订单与客户管理（CRUD）**：支持分页、搜索、多维筛选与排序；点击行可展开关联详情抽屉（商品明细、支付记录、评价、历史订单）；支持事务级新增、状态/地址编辑与外键安全删除（`409 Conflict` 冲突提示及 `?cascade=true` 级联删除）。
- **Mercado Ledger 前端界面（`frontend/`）**：基于 React 19 + Vite + TypeScript + Tailwind CSS + Recharts 打造，支持亮/暗双色主题，每张分析卡片均配备 **View SQL** 抽屉按钮。
- **SQL & Schema 浏览器**：实时读取 `/api/meta/schema` 展示交互式 ER 关系图、表结构/外键详情以及可复制的 SQL 查询库。

---

## 数据库建模与 SQL 分析亮点

### 9 张核心数据表概览

| 表名 | 说明 | 记录数 |
| :--- | :--- | ---: |
| `orders` | 订单主表（状态、下单/审核/发货/送达时间戳） | 99,441 |
| `customers` | 客户表（订单级 `customer_id` 与账户级 `customer_unique_id`） | 99,441 |
| `order_items` | 订单商品明细（复合主键，关联商品与卖家） | 112,650 |
| `order_payments` | 订单支付记录（支持多笔/分期支付） | 103,886 |
| `order_reviews` | 订单评价（1–5 星评分与评论） | 99,224 |
| `products` | 商品属性表（品类、尺寸、重量） | 32,951 |
| `product_categories` | 葡语–英语商品品类翻译字典表 | 73 |
| `sellers` | 卖家信息表（所在城市与州） | 3,095 |
| `geolocation` | 巴西 5 位邮编去重地理坐标表 | 19,015 |

### 关键业务指标速览（直接由 `db/olist.db` 计算）

- **总成交额（GMV）**：`R$ 15,735,527.03`
- **总订单数 / 已送达订单**：`99,441` / `96,478`
- **独立有效客户数**：`94,990`
- **平均客单价（AOV）**：`R$ 160.24`
- **复购率（Repeat Purchase Rate）**：`3.04%`
- **平均评价分（Avg Review Score）**：`4.09 / 5.0`

---

## 项目目录结构

```text
5003_project/
├── data/
│   └── raw/                          # 9 个 Olist 原始 CSV 数据集（未入库，需按下方指引下载放入）
├── db/
│   ├── schema.sql                    # 3NF SQLite 建表 DDL 与索引定义
│   ├── load_olist.py                 # 数据清洗与 ETL 入库脚本（生成 db/olist.db）
│   ├── analytics_queries.sql         # 9 条核心纯 SQL 分析查询
│   ├── queries.py                    # SQL 加载与计时执行辅助模块
│   └── olist.db                      # 构建生成的 SQLite 数据库文件（未入库，按下方指引重建）
├── backend/
│   ├── main.py                       # FastAPI 入口、CORS 配置与静态前端托管
│   ├── db.py                         # SQLite 连接管理与计时查询工具
│   ├── schemas.py                    # Pydantic 请求体校验模型
│   ├── routers/                      # meta / analytics / orders / customers 路由
│   ├── requirements.txt              # 后端依赖列表
│   └── run.sh                        # 后端启动脚本（默认监听 127.0.0.1:8000）
├── frontend/
│   ├── src/                          # React + TypeScript + Tailwind + Recharts 源码
│   └── package.json                  # 前端依赖与脚本（构建产物 dist/ 需先 npm run build）
├── tests/
│   ├── test_database.py              # 数据库完整性、外键与 SQL 一致性测试
│   ├── test_api.py                   # 后端 API 与 CRUD 事务生命周期测试
│   └── test_frontend_integration.py  # Vite 代理与无头浏览器集成测试
├── docs/
│   ├── api_contract.md               # REST API 接口契约文档
│   └── design_spec.md                # Mercado Ledger UI/UX 设计规范
├── report/
│   ├── project_report.md             # 完整技术与商业分析报告
│   └── figures/                      # 核心界面截图
├── demo/
│   ├── olist_demo.mp4                # 全栈功能演示视频
│   └── record_demo.mjs               # 可复现录屏脚本
└── README.md                         # 本项目说明文档
```

---

## 环境要求与快速启动指南

为保持仓库轻量，**原始 CSV 数据集、`db/olist.db` 数据库文件以及 `node_modules/` / `backend/.packages/` / `frontend/dist/` 等依赖与构建产物均未包含在 Git 仓库中**。首次克隆仓库后，请按以下步骤初始化并运行项目。

### 前置环境
- **Python 3.10+**（ETL 脚本依赖 `pandas`，后端依赖 `fastapi`、`uvicorn`、`pydantic`，测试依赖 `pytest`）
- **Node.js 18+ & npm**（用于安装前端依赖并构建 `frontend/dist/`）

### 1. 下载并放置 Olist 原始数据集
从 Kaggle 下载 **Brazilian E-Commerce Public Dataset by Olist**：
- 数据集地址：https://www.kaggle.com/datasets/olistbr/brazilian-ecommerce

解压后，将以下 **9 个 CSV 文件** 放入 `data/raw/` 目录：
- `olist_customers_dataset.csv`
- `olist_geolocation_dataset.csv`
- `olist_order_items_dataset.csv`
- `olist_order_payments_dataset.csv`
- `olist_order_reviews_dataset.csv`
- `olist_orders_dataset.csv`
- `olist_products_dataset.csv`
- `olist_sellers_dataset.csv`
- `product_category_name_translation.csv`

### 2. 安装 Python 依赖并构建数据库
在你的 Python 环境（或虚拟环境）中安装依赖，或直接安装到 `backend/.packages/`（`backend/run.sh` 会自动加载该目录）：
```bash
# 安装后端与数据导入所需 Python 依赖
pip install -r backend/requirements.txt pandas

# 从 data/raw/ 导入数据并生成 db/olist.db
python db/load_olist.py
```
> 注：如需完全隔离本地依赖供 `./backend/run.sh` 自动加载，可执行：
> `pip install -r backend/requirements.txt --target backend/.packages`

### 3. 安装前端依赖并构建生产页面
```bash
npm --prefix frontend install
npm --prefix frontend run build
```
构建完成后会生成 `frontend/dist/`，后端服务会自动托管该静态页面。

### 4. 启动后端服务
```bash
# 若使用自定义 Python 路径，可通过 PYTHON_BIN 指定，例如：PYTHON_BIN=$(which python3) ./backend/run.sh
./backend/run.sh
```
> 注：`backend/run.sh` 默认 `PYTHON_BIN=/opt/miniconda3/envs/gemini/bin/python`，如本机 Python 路径不同，请传入 `PYTHON_BIN=$(which python3)` 或直接运行：
> `PYTHONPATH=backend python -m uvicorn main:app --host 127.0.0.1 --port 8000`

- 应用访问地址：**http://127.0.0.1:8000**（自动托管 `frontend/dist/`）
- OpenAPI 交互式接口文档：**http://127.0.0.1:8000/docs**

### 5. 前端开发模式（可选，热更新调试）
保持后端在 `8000` 端口运行，另开终端执行：
```bash
npm --prefix frontend run dev
```
Vite 开发服务器会自动将 `/api` 请求代理至 `http://127.0.0.1:8000`。

### 6. 运行自动化测试套件
```bash
pip install pytest httpx  # 如尚未安装测试依赖
python -m pytest tests/
```

---

## 项目文档与报告索引

- **完整项目分析报告**：[report/project_report.md](report/project_report.md)
- **REST API 接口契约**：[docs/api_contract.md](docs/api_contract.md)
- **UI/UX 设计规范**：[docs/design_spec.md](docs/design_spec.md)
- **演示视频与截图**：[demo/](demo/)、[report/figures/](report/figures/)
