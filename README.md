# 安居算 · 住房公积金贷款综合计算器

**[在线使用安居算](https://gjj.xingcunxu.abrdns.com/)** · [English](#english)

买房时，公积金拿多少付首付，留下多少冲抵月供？安居算把首付、逐月还贷和提前还款放在同一份计划里，帮你比较等额本金与等额本息的月供、总利息和实际现金支出。

## 从一笔贷款开始

打开网站即可用示例参数试算。房价 45 万元，贷款 30 万元，期限 20 年，示例年利率 2.6%。公积金账户余额 10 万元，每月缴存 3,700 元。

默认选择**等额本金**，首月月供为 1,900 元。选择「预留门槛」后，按首月月供的 6 倍留出 11,400 元，剩余 88,600 元用于首付。这样，15 万元首付中需要自备现金 **61,400 元**。

1. **调整首付分配。** 填入房价、贷款和公积金数据。可以选择不提取、预留门槛或最大提取，也可以直接填写金额。默认在逐月冲抵时继续保留门槛余额。
2. **比较还款方式。** 点击「还款概览」或对比表的列标题即可切换。预留模式会随还款方式重算提取额。想在相同首付条件下比较两种方案，可手动填入固定提取额。
3. **模拟提前还款。** 添加一笔或多笔计划，指定还款月份，选择公积金、现金或两者组合。查看每笔还款后的剩余本金、预计剩余利息和月供变化。
4. **查看现金流。** 在趋势图中切换月供、公积金余额、剩余本金与现金还贷，按月或按年查看明细，也可复制或导出 CSV。

## 测算范围

计算在浏览器本地完成，使用单个公积金账户，金额单位为人民币元。模型按月先计入缴存，再扣常规月供，最后处理当月提前还款。部分提前还款后维持原到期日，重算后续月供并继续逐月冲抵。

页面按原计划首月月供和设定倍数计算留存门槛。模型要求每笔提前还款后账户余额严格高于门槛，纯现金还款也适用。示例利率、提取条件和留存规则均为测算假设，实际办理请向当地住房公积金中心和贷款银行确认。

## 本地运行

在仓库根目录运行下方命令，然后打开 [本地页面](http://127.0.0.1:5173/)。需要 Python 3，无需安装前端依赖或构建。

```sh
python -m http.server 5173 --bind 127.0.0.1
```

页面结构和样式见 [index.html](index.html) 与 [style.css](style.css)，交互和图表见 [app.js](app.js)，还款计算、年度汇总及 CSV 生成见 [model.js](model.js)。

---

## English

### Anjusuan · Housing Provident Fund Loan Calculator

**[Open the calculator](https://gjj.xingcunxu.abrdns.com/)** · [返回中文](#安居算--住房公积金贷款综合计算器)

How much of your housing provident fund should you use for the down payment, and how much should you keep for monthly repayments? Anjusuan compares equal principal and equal installment loans across one repayment schedule, including interest, early repayments and out-of-pocket costs. The calculator interface is in Chinese.

### Try the example

The example uses a CNY 450,000 home, a CNY 300,000 loan over 20 years at an illustrative annual rate of 2.6%, a fund balance of CNY 100,000 and monthly contributions of CNY 3,700.

With **equal principal** selected by default, the first payment is CNY 1,900. Reserving six times that amount leaves CNY 11,400 in the account and makes CNY 88,600 available for the down payment. You would need **CNY 61,400 in cash** to cover the rest of the CNY 150,000 down payment.

1. **Allocate the down payment.** Withdraw nothing, keep a reserve, withdraw the maximum or enter a custom amount. By default, monthly deductions also preserve the reserve.
2. **Compare repayment methods.** Use the overview buttons or click a column heading in the comparison table. Reserve mode recalculates the withdrawal when you switch methods. Enter a fixed amount to compare both methods with the same down payment allocation.
3. **Plan early repayments.** Choose a month and use fund savings, cash or both. Add multiple payments to see how each affects outstanding principal, projected remaining interest and subsequent installments.
4. **Review cash flow.** Chart monthly payments, fund balance, outstanding principal and cash payments. View monthly or annual schedules and copy or export them as CSV.

### Model assumptions

Calculations run locally in your browser and use one fund account. All amounts are in CNY. Each month, the model credits contributions, deducts the scheduled payment and then processes early repayments. After a partial prepayment, it keeps the original maturity date, recalculates installments and continues monthly fund deductions.

The reserve equals the original first monthly payment multiplied by the selected factor. The model requires the balance to stay strictly above that threshold after every early repayment, including cash-only payments. Rates, withdrawal conditions and reserve rules are illustrative. Confirm the applicable terms with your local housing provident fund center and lender.

### Run locally

From the repository root, run the following command with Python 3 and open the [local calculator](http://127.0.0.1:5173/). No frontend dependencies or build step are required.

```sh
python -m http.server 5173 --bind 127.0.0.1
```

See [index.html](index.html) and [style.css](style.css) for layout and styling, [app.js](app.js) for interactions and charts, and [model.js](model.js) for calculations, annual summaries and CSV generation.
